//初始时获取未回单信息
mobileActions.getOrderPodList = function ($, request,  response) {
    logger.info("=========getOrderPodList========");
    var row = request.getBody();//获取参数信息
    var args = row.args;
    var pageNums = (args.pageNum-1);//分页
    //获取查询条件
    var searchL = row.args.restrictions;
    logger.info("=========args========"+args);    

    var selectSql = $.queryService.select('tm_order_pod_app').eq("pod_status","unuploaded");

   //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, selectSql, "tm_order_pod_app");
      //==判断是否是司机登录===
    if(!common.isNullOrEmpty($.extId) && !common.isNullOrEmpty($.userName)){
        if($.userName=="DEFAULT.CARRIER_ADMIN"){
           returnSql = returnSql.eq("sp__driver_tel",$.extId);
        }
    }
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

   var selectSql = $.queryService.select('tm_order_pod_app').eq("pod_status","uploaded");

  //调用公共方法返回sql
   var returnSql= common.appSearch($, searchL, selectSql, "tm_order_pod_app");
       //==判断是否是司机登录===
    if(!common.isNullOrEmpty($.extId) && !common.isNullOrEmpty($.userName)){
        if($.userName=="DEFAULT.CARRIER_ADMIN"){
           returnSql = returnSql.eq("sp__driver_tel",$.extId);
        }
    }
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
    var is_driver = body.aux.is_driver;//是否为司机

    var sendList =common.arrayList();//支架发送wms数据
    logger.info("row.execute_bu======="+row.execute_bu)
      //时间转换
    if(!common.isNullOrEmpty(aux.time)){
       aux.time =  common.parseDateTime(aux.time, 'yyyy-MM-dd HH:mm:ss');
       aux.sign_time= aux.time
    }
    //组装文件
      var fileStr="";
      if(!common.isNullOrEmpty(aux.files)){
         var parmList = aux.files.split('|');
         parmList.forEach(function(img) {
            var documentData = $.queryService.select("document").eq("code", img).find();
            if(documentData!=null){
               var auxFiles =documentData.filename +"="+ img;
               fileStr+=auxFiles+"|";
            }
         })
         fileStr = fileStr.replace(/\|$/, "");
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
      row.put("image_group",fileStr);//文件
      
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
        logMap.put("image_address",fileStr);//文件
        logMap.put("remark",aux.remark);//备注
        logMap.put("status_code_gid","TRINA.POD_MANUAL");
        if(is_driver){
            logMap.put("is_driver","1");
        }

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
    var detailData = body.aux.detailData;//明细数据
    var headData = body.aux.headData;//签收状态、图片等数据

    logger.info("row.execute_bu======="+row.execute_bu)
    var sendList =common.arrayList();
    var detailSend =common.arrayList();//发送接口明细
      //时间转换
    if(!common.isNullOrEmpty(headData.time)){
       headData.time =  common.parseDateTime(headData.time, 'yyyy-MM-dd HH:mm:ss');
       //aux.sign_time= aux.time
    }
    var uploadSignTime=0
    var singTime = headData.time;
    var filse = headData.files;
      //组装文件
      var fileStr="";
      if(!common.isNullOrEmpty(filse)){
         var parmList = filse.split('|');
         parmList.forEach(function(img) {
            var documentData = $.queryService.select("document").eq("code", img).find();
            if(documentData!=null){
               var auxFiles =documentData.filename +"="+ img;
               fileStr+=auxFiles+"|";
            }
         })
         fileStr = fileStr.replace(/\|$/, "");
      } 
   //判断是否支架
   if(row.execute_bu=="TBU"){
      var ieList=$.queryService.select("tm_ie_shipmentstatus").eq("out_bond_id",row.id).eq("sign_type","整单签收").findAll()
     if(ieList.size()>0){
        throw "回单已经整单签收，无法再次根据明细签收！"
     }
      //判断提示
    if(singTime==null || singTime=="") {
         throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_detail_sign.time_empty")

      }else {
        uploadSignTime = (parseFloat((new Date().getTime()) - (new Date(singTime).getTime()))/(1000*60*60*24)).toFixed(2);
        if (uploadSignTime < 0) {
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_detail_sign.evening_time")

        }
      }
      if (filse==null || filse=="") {
         throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_detail_sign.file")
      } 
      //获取签收明细数据
      var listLine= common.arrayList();
      var totleQty=0;
      logger.info("detailData===="+common.toJson(detailData))

      for (var i = 0; i < detailData.length; i++) {
        var line = detailData[i];
        var signQty=line.sign_qty+line.this_qty;
        if(signQty>line.qty){
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_detail_sign.qty")
        }
        totleQty+=line.this_qty;
        var lineMap =common.hashMap();
            lineMap.put("sign_qty",signQty);//签收数量
            lineMap.put("product_code",line.product_code);//料号
            lineMap.put("product_name",line.product_name);//货物名称
            //lineMap.put("loading_result_id",line.id);//物料id
         $.queryService.createUpdate("tm_loading_result_line").set(lineMap).eq("id",line.line__id).update();
            lineMap.put("result_line_id",line.line__id);//物料id
            lineMap.put("this_qty",line.this_qty);//本次签收数量
            listLine.add(lineMap);
         //=====明细数据发送wms数据===========     
         if(row.data_source!='input'){  
            line.put("line__sign_qty",line.this_qty);
            detailSend.add(line);
         }
      }
     
       var sgQty= row.sign_qty+totleQty;
       logger.info("sgQty==="+sgQty);
      //更新头表回单表信息
          row.put("sign_time",singTime);
          row.put("sign_qty",sgQty);
          row.put("sign_status",headData.sign_status);//签收状态
          if(!common.isNullOrEmptyNew(filse)){
            row.put("pod_status","uploaded");//回单状态-已上传
          }
          row.put("sign_remark",headData.remark);//备注
          row.put("image_group",fileStr);//文件
          //因createUpdate不能触发事件,必须使用update
          $.queryService.update("tm_lw_pod", row);
      //====记录签收记录=========
        row.put("pod_id",row.id);
        row.put("event_qty",totleQty);
        common.tbu_sign_event_log ($, row, "明细签收", listLine);
      //===发送签收数据给wms====
        if(row.data_source!='input'){
          sendList.add(row)
      }
      try{  
        if(sendList.size()>0){
         // common.sign_result_to_wms($, sendList, "I", "明细签收", detailSend);
        }
      }catch(e){
        logger.info("明细签收错误信息："+e)
      }
   }else{
      throw '非支架回单，无法明细签收！'
   }

   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
 }


 
//初始获取签收的数据明细tm_ie_shipmentstatus
mobileActions.getAppIeShipmentStatus = function ($, request,  response) {
   logger.info("=========getAppIeShipmentStatus========");
    var row = request.getBody();//获取参数信息  
    var podId = row.args.podId;
    var lineList;
   if(row.execute_bu=="TBU"){
     lineList = $.queryService.select('tm_ie_shipmentstatus').eq('out_bond_id', podId).findAll();
   }else{
     lineList = $.queryService.select('tm_ie_shipmentstatus').eq('pod_no', podId).findAll();;
   }

     logger.info("=========lineList========"+lineList.size());                                              

   //返回参数
   var map = common.hashMap();
       map.put("datas",lineList);
    response.data = map;
    response.message = 'success'
 }

 
//删除签收的数据明细tm_ie_shipmentstatus
mobileActions.getOrderPodDelete = function ($, request,  response) {
   logger.info("=========getOrderPodDelete========");
    var body = request.getBody();//获取参数信息  
    var row = body.args.row;
    logger.info("row==="+common.toJson(row))
    //执行delete,触发事件
    $.queryService.delete("tm_ie_shipmentstatus_query", row.id);
   // $.queryService.delete('tm_ie_shipmentstatus_query').eq("id", row.id).execute();

   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
 }


 //修改签收的数据明细tm_ie_shipmentstatus
mobileActions.getAppUpdatePodSign = function ($, request,  response) {
   logger.info("=========getAppUpdatePodSign========");
    var body = request.getBody();//获取参数信息  
    var row = body.args.row;
    logger.info("row==="+common.toJson(row))
    //执行修改数量,触发事件  
   $.queryService.createUpdate("tm_ie_shipmentstatus_query").set("sign_qty",row.sign_qty).eq("id",row.id).update();

   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
 }

 