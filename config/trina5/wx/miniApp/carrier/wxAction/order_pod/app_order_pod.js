//初始时获取未回单信息
mobileActions.getOrderPodList = function ($, request,  response) {
    logger.info("=========getOrderPodList========");
    var row = request.getBody();//获取参数信息
    var args = row.args;
    var pageNums = (args.pageNum-1);//分页
    //获取查询条件
    var searchL = row.args.restrictions;
    logger.info("=========args========"+args);    

    var selectSql = $.queryService.select('tm_order_pod_app').isNull("sign_status");

   //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, selectSql, "tm_order_pod_app");
    var shipmentList;
    if(!common.isNullOrEmpty(searchL)){
        shipmentList =returnSql.findAll();
     }else{
        shipmentList =returnSql.find(pageNums, args.pageSize);
     }
     logger.info("=========shipmentList========"+shipmentList.size()); 
   //返回参数
   var map = common.hashMap();
       map.put("datas", shipmentList);
    response.data = map;
    response.message = 'success'
  }



  //初始时获取已经回单信息
mobileActions.getOrderPodSingList = function ($, request,  response) {
   logger.info("=========getOrderPodSingList========");
   var row = request.getBody();//获取参数信息
   var args = row.args;
   var pageNums = (args.pageNum-1);//分页
   //获取查询条件
   var searchL = row.args.restrictions;
   logger.info("=========args========"+args);    

   var selectSql = $.queryService.select('tm_order_pod_app').isNotNull("sign_status");

  //调用公共方法返回sql
   var returnSql= common.appSearch($, searchL, selectSql, "tm_order_pod_app");
   var shipmentList;
   if(!common.isNullOrEmpty(searchL)){
       shipmentList =returnSql.findAll();
    }else{
       shipmentList =returnSql.find(pageNums, args.pageSize);
    }
    logger.info("=========shipmentList========"+shipmentList.size()); 
  //返回参数
  var map = common.hashMap();
      map.put("datas", shipmentList);
   response.data = map;
   response.message = 'success'
 }

 

//初始时获取支架明细物料信息
mobileActions.getTbuOrderPodSingDetailList = function ($, request,  response) {
   logger.info("=========getTbuOrderPodSingDetailList========");
    var row = request.getBody();//获取参数信息  
    var podId = row.args.podId;
    var lineList = $.queryService.select('tm_tbu_order_pallet_query').eq('lw_pod_id', podId).findAll();;

     logger.info("=========lineList========"+lineList.size());                                              

   //返回参数
   var map = common.hashMap();
       map.put("datas",lineList);
    response.data = map;
    response.message = 'success'
 }


 //回单签收：包含支架、组件、储能、主材整单签收；
 mobileActions.getOrderPodAllSign = function ($, request,  response) {
    var body = request.getBody();//获取参数信息  
    var row = body.aux.row;//回单界面数据
    var aux = body.aux.aux;//签收状态、图片等数据
  
    var sendList =common.arrayList();//支架发送wms数据
    logger.info("row.execute_bu======="+row.execute_bu)
      //时间转换
    if(!common.isNullOrEmpty(aux.time)){
       aux.time =  common.parseDateTime(aux.time, 'yyyy-MM-dd HH:mm:ss');
       aux.sign_time= aux.time
    }
   //判断是否支架
   if(row.execute_bu=="TBU"){
          //如果状态等于处理驳回
        if(row.sign_status =="正常签收" || row.sign_status =="异常签收"){
          var args= [row.pod_no];
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_all_sign.sign", args, "默认内容"); 
      }
      if (common.isNullOrEmptyNew(aux.files)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_detail_sign.file")
     } 
      //var map=common.hashMap();
      //处理时间为空，则为当前时间
      if(aux.time==null || aux.time==''){
        row.put("sign_time",$.now());
      }else{
        row.put("sign_time",aux.time) 
      }
      logger.info("aux.sign_status===="+aux.sign_status)
      row.put("sign_qty",aux.sign_qty);//签收数量
      row.put("sign_status",aux.sign_status);//签收状态
      row.put("sign_remark",aux.remark);//备注
      row.put("image_group",aux.files);//文件
      
      if(!common.isNullOrEmptyNew(aux.files)){
        row.put("pod_status","uploaded");//回单状态-已上传
      }
      //====更新明细========
      var detaileD=$.queryService.select("tm_loading_result_line").eq("lw_pod_id",row.id).findAll()
      detaileD.forEach(function(aux){
         $.queryService.createUpdate("tm_loading_result_line").set("sign_qty",aux.qty).eq("id",aux.id).update();
      })

      //因createUpdate不能触发事件,必须使用update
      $.queryService.update("tm_lw_pod", row);
      //发送wms签收数据
     if(row.data_source!='input'){
        sendList.add(row)
     }
      
      //====记录签收记录=========
      row.put("pod_id",row.id);
      row.put("event_qty",aux.sign_qty);
      common.tbu_sign_event_log ($, row, "整单签收", common.arrayList());

    //===发送签收数据====
    try{  
      if(sendList.size()>0){
       common.sign_result_to_wms($, sendList, "I", "整单签收", common.arrayList());
      }
    }catch(e){
       logger.info("整单签收错误信息："+e)
     }

   }else{
      //==========组件、储能、主材签收==========
      var logMap = common.hashMap();
        logMap.put("pod_no",row.id);//id
        logMap.put("shipment_no",row.shipment_no);//运单
        logMap.put("shipment_id",row.shipment_id);
        logMap.put("sign_time",aux.sign_time);//签收时间
        logMap.put("sign_status",aux.sign_status);//签收状态
        logMap.put("sign_qty",aux.sign_qty);//签收数量
        logMap.put("image_address",aux.files);//文件
        logMap.put("remark",aux.remark);//备注
        logMap.put("status_code_gid","TRINA.POD_MANUAL");
       
    $.queryService.insert("tm_ie_shipmentstatus_query", logMap);  

   }
    
   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
 }



 //回单签收：支架明细签收
 mobileActions.getOrderPodDetailSign = function ($, request,  response) {
    var body = request.getBody();//获取参数信息  
    var row = body.aux.row;//回单界面数据
    var aux = body.aux.aux;//签收状态、图片等数据
  
    logger.info("row.execute_bu======="+row.execute_bu)
      //时间转换
    if(!common.isNullOrEmpty(aux.time)){
       aux.time =  common.parseDateTime(aux.time, 'yyyy-MM-dd HH:mm:ss');
       aux.sign_time= aux.time
    }
   //判断是否支架
   if(row.execute_bu=="TBU"){
      
   }else{
     

   }
    
   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
 }