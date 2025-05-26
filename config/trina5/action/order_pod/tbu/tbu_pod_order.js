/**
* 回单签收--》整单签收
* 描述: 1、选择整单出库单进行签收
* @param $
* @auth hss 20250121
*/
actions.tbu_pod_all_sign = function($, namespace, request, response) {
    logger.info("===================开始执行》整单签收========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var sign = actionData.aux;//获取弹出框数据
    var aux= sign.signDate
  var sendList =common.arrayList();
    //===循环增加处理记录====
    rows.forEach(function(row){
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
    });
   
    //===发送签收数据====
    try{  
      if(sendList.size()>0){
       common.sign_result_to_wms($, sendList, "I", "整单签收", common.arrayList());
      }
    }catch(e){
       logger.info("整单签收错误信息："+e)
    }
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
  }

  
  
  /**
* 明细签收--》弹出相关明细数据
* 描述: 1、选择整单出库单,进行查询物料明细。
* @param $
* @auth hss 20250121
*/
actions.tbu_pod_detail_line = function($, namespace, request, response) {
    logger.info("===================开始执行》查询明细========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    var list = common.arrayList();
    var headMap = common.hashMap();
    //===循环查询记录====
    rows.forEach(function(row){
         //查询出库下托盘物料明细
        var palletList=$.queryService.select("tm_tbu_order_pallet_query").eq("lw_pod_id",row.id).findAll()
        palletList.forEach(function(aux){
            var map=common.hashMap();
                map.put("pallet_no",aux.pallet_no);//托盘
                map.put("source_location_name",aux.source_location_name);//发货地名
                map.put("source_location_detail",aux.source_location_detail);
                map.put("dest_location_name",aux.dest_location_name);//名称名称
                map.put("dest_location_detail",aux.dest_location_detail);
                map.put("total_weight",aux.total_weight);
                map.put("volume_per_pallet",aux.volume_per_pallet);
                map.put("length",aux.length);
                map.put("width",aux.width);
                map.put("height",aux.height);
                map.put("product_code",aux.line__product_code);//料号
                map.put("product_name",aux.line__product_name);//货物品名
                map.put("qty",aux.line__qty);//出库数量
                map.put("sign_qty",aux.line__sign_qty);//已签收数量
                var qtys =aux.line__qty-aux.line__sign_qty;
                map.put("this_qty",qtys<0?0:qtys);//本次签收数量
                map.put("id",aux.line__id);//物料表id
                //接口信息
                map.put("project",aux.project);
                map.put("shipper_no",aux.shipper_no);
                map.put("recipient_no",aux.recipient_no);
                map.put("line__line_id",aux.line__line_id);
                list.add(map)
        })  
        headMap.put("image_group",row.image_group);
    });
    
        headMap.put("time",common.now());
        headMap.put("sign_status","正常签收");
    //构造panel的空数组数据
    response.code="dataset";
    response.data={
        name: 'detailData',
        value: {
                "rows": list
                }
        }
      var map1 = {
        "name": "headData",
        "value": headMap
        };
    
     response.appendCode('dataset');
     response.appendData(map1);
  }


  /**
* 明细签收--》按照明细签收
* 描述: 1、根据明细填写的本次应签收数量进行签收
* @param $
* @auth hss 20250121
*/
actions.tbu_pod_detail_sign = function($, namespace, request, response) {
    logger.info("===================开始执行》明细签收========================")
    var queryService = $.getQueryService()
    var aux = request.body.aux;
    var detailData = aux.detailData.rows;
    var rows = aux.rows;
    var headData = aux.headData;
    var singTime = headData.time;
    var filse = headData.image_group;
    var uploadSignTime=0
    var sendList =common.arrayList();
    var detailSend =common.arrayList();//发送接口明细
    var row =rows.get(0);//头信息
    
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
         $.queryService.createUpdate("tm_loading_result_line").set(lineMap).eq("id",line.id).update();
            lineMap.put("result_line_id",line.id);//物料id
            lineMap.put("this_qty",line.this_qty);//本次签收数量
            listLine.add(lineMap);
         //=====明细数据发送wms数据===========     
         if(row.data_source!='input'){  
            line.put("line__sign_qty",line.this_qty);
            detailSend.add(line);
         }
      }
     
    //更新头表回单表信息
        row.put("sign_time",singTime);
        row.put("sign_qty",row.sign_qty+totleQty);
        row.put("sign_status",headData.sign_status);//签收状态
        if(!common.isNullOrEmptyNew(filse)){
          row.put("pod_status","uploaded");//回单状态-已上传
        }
        row.put("sign_remark",headData.remark);//备注
        row.put("image_group",filse);//文件
         //因createUpdate不能触发事件,必须使用update
         $.queryService.update("tm_lw_pod", row);
     //====记录签收记录=========
      row.put("pod_id",rows.get(0).id);
      row.put("event_qty",totleQty);
      common.tbu_sign_event_log ($, row, "明细签收", listLine);
    //===发送签收数据给wms====
      if(row.data_source!='input'){
        sendList.add(row)
     }
    try{  
      if(sendList.size()>0){
        common.sign_result_to_wms($, sendList, "I", "明细签收", detailSend);
      }
    }catch(e){
       logger.info("明细签收错误信息："+e)
    }
      //记录签收记录表和签收明细物料的关系
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
  }


 /**
* 查询记录表中间关系
* @param $
* @auth hss 20250121
*/
actions.tbu_pod_sign_middle_relation = function($, namespace, request, response) {
  logger.info("===================开始执行》中间表关系========================")
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var list = common.arrayList();
  //===循环查询记录====
  rows.forEach(function(row){
       //查询出库下托盘物料明细
      var middleList=$.queryService.select("tm_sign_middle_relation").eq("shipment_status_id",row.id).findAll()
      middleList.forEach(function(aux){
          var map=common.hashMap();
              map.put("product_code",aux.product_code);//料号
              map.put("product_name",aux.product_name);//货物品名
              map.put("qty",aux.qty);//出库数量
              list.add(map)
      })  
  });
 
  //构造panel的空数组数据
  response.code="dataset";
  response.data={
      name: 'middleData',
      value: {
              "rows": list
              }
      }
}


/**
* 删除签收数据,并恢复已经得签收的数据
* @param $
* @auth hss 20250121
*/
actions.tbu_pod_sign_middle_delete = function($, namespace, request, response) {
  logger.info("===================开始执行》删除========================")
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var sendList =common.arrayList();
  var typeSend;
  var detailSend =common.arrayList();//发送接口明细
  //查询托盘数据
  var podLits=common.arrayList();
  if(rows.size()>0){
     podLits=$.queryService.select("tm_lw_pod").eq("id",rows.get(0).out_bond_id).findAll();
  }
  if(podLits.size()==0){
     throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_sign_middle_delete.out_bond");
  }

  var pods= podLits.get(0);
    //运单已经确认的数据就无法删除
    var shipmentS = $.queryService.select("tm_shipment").eq('shipment_no',pods.shipment_no).in("shipment_type","2,1").findAll()
    shipmentS.forEach(function(st){
      if(st.confirm_status == 'CONFIRMED' || st.confirm_status=='CLOSED' || st.confirm_status=='BS_COMPLETED'){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tbu_pod_sign_middle_delete.confirm_status");
      }
    })
   
  //===循环查询记录====
  rows.forEach(function(row){
       //查询出库下托盘物料明细，同时更新头上签收数据
       var middleList=$.queryService.select("tm_sign_middle_relation").eq("shipment_status_id",row.id).findAll();
       if(middleList.size()>0){
        typeSend="明细签收";
          middleList.forEach(function(aux){
            var liens=$.queryService.select("tm_tbu_order_pallet_query").eq("line__id",aux.result_line_id).find();
            var  qtys = liens.line__sign_qty-aux.qty;
            if(qtys<0){qtys=0}
            $.queryService.createUpdate("tm_loading_result_line").set("sign_qty",qtys).eq("id",aux.result_line_id).update();
              
            if(pods.data_source!='input'){//只限制非手工创建
                  liens.put("line__sign_qty",aux.qty);
                  detailSend.add(liens);//放入接口明细
              }
         }) 
       }else{
        typeSend="整单签收";
          //整单签收逻辑
          var resultLine=$.queryService.select("tm_loading_result_line").eq("lw_pod_id",row.out_bond_id).findAll();
          resultLine.forEach(function(aux){
              aux.put("sign_qty",0);
          })
          $.queryService.batchUpdate("tm_loading_result_line",resultLine, "sign_qty");
       }
       //var map =common.hashMap();
       var totleQty = pods.sign_qty-row.sign_qty;
           totleQty = totleQty<0?0:totleQty
           pods.put("sign_qty",totleQty);//签收数量
       if(totleQty==0 || totleQty<0){
           //TODO 待确认
           pods.put("sign_status",null);
           pods.put("pod_status",null);
           pods.put("sign_time",null);
           pods.put("image_group",null);
       }else{
          pods.put("pod_status","uploaded");
       }
      //因createUpdate不能触发事件,必须使用update,还原主表的签收数据
      $.queryService.update("tm_lw_pod", pods);
       //删除关系表
       $.queryService.delete('tm_ie_shipmentstatus').eq("id", row.id).execute();
       //删除回单,导入的不发送WMS
        if(pods.data_source!='input'){
           sendList.add(pods);     
         }
       
  });

  //===发送签收数据给wms====
  try{  
    if(sendList.size()>0){
      common.sign_result_to_wms($, sendList, "D", typeSend, detailSend);
    }
  }catch(e){
     logger.info("明细签收错误信息："+e)
  }
  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}


  //写入签收记录表相关信息
  common.tbu_sign_event_log = function($, row, type, detalList) {
    var logMap = common.hashMap();
        logMap.put("out_bond_id",row.pod_id);//id
        logMap.put("out_bond_no",row.pod_no);//出库单号
        logMap.put("sign_time",row.sign_time);//签收时间
        logMap.put("sign_status",row.sign_status);//签收状态
        logMap.put("sign_qty",row.event_qty);//签收数量
        logMap.put("sign_type",type);//签收类型
        logMap.put("files",row.image_group);//文件
        logMap.put("remark",row.remark);//备注
    $.queryService.insert("tm_ie_shipmentstatus", logMap);  

    logger.info("detalList==========="+detalList.size())
    //签收明细
      detalList.forEach(function(aux){
          aux.put("shipment_status_id",logMap.id);
          aux.put("result_line_id",aux.result_line_id);//物料id
          aux.put("qty",aux.this_qty);//记录本次签收数量
        $.queryService.insert("tm_sign_middle_relation", aux);  
      })
    
}   


//回单确认按钮
actions.tm_lw_pod_tub_confirm = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  //调用确认公共方法
  common.tub_pod_common_confirm($, rows);
}

//整单签收公共方法: rows回单list
common.tub_pod_common_signs = function($, row, aux) {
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
        //====记录签收记录=========
        row.put("pod_id",row.id);
        row.put("event_qty",aux.sign_qty);
        common.tbu_sign_event_log ($, row, "整单签收", common.arrayList());
    
    return row; 
}

//回单确认公共方法
common.tub_pod_common_confirm = function($, podList) {
  var shipemntList=common.arrayList()
  podList.forEach(function (item){
    if(item.pod_status=="unuploaded"){
      throw '回单状态不是已上传，请先上传回单信息！'
    }
     shipemntList.add(item.id)
})

  $.queryService.createUpdate("tm_lw_pod").in("id",shipemntList)
        .set("confirm_status","CONFIRMED").update();
  
}   