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
    var aux = actionData.aux;//获取弹出框数据
    //===循环增加处理记录====
    rows.forEach(function(row){
        //如果状态等于处理驳回
        if(row.sign_status ==null || row.sign_status ==""){
            throw "出库单已经签收，无法再次签收"
        }
        var map=common.hashMap();
        //处理时间为空，则为当前时间
        if(aux.time==null || aux.time==''){
            map.put("sign_time",$.now());
        }else{
            map.put("sign_time",aux.time) 
        }
        map.put("sign_qty",aux.sign_qty);//签收数量
        map.put("sign_status",aux.sign_status);//签收状态
        map.put("sign_remark",aux.remark);//备注
        map.put("file",aux.files);//文件
        map.put("pod_status","allSign");//回单状态-全部签收
        $.queryService.createUpdate("tm_lw_pod").set(map).eq("id",row.id).update();
        //====记录签收记录=========
        map.put("pod_no",row.pod_no);
        map.put("pod_id",row.id);
        common.tbu_sign_event_log ($, map, "整单签收", common.arrayList());
    });
    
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
                list.add(map)
        })  
    });
    var headMap = common.hashMap();
        headMap.put("time",common.now());
        headMap.put("file",null);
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
    logger.info("============aux============" + aux)
    var detailData = aux.detailData.rows;
    var rows = aux.rows;
    var headData = aux.headData;
    var singTime = headData.time;
    var filse = headData.file;
    var uploadSignTime=0
    if(singTime==null || singTime=="") {
         throw '签收时间不能为空，请选择签收时间';
      }else {
        uploadSignTime = (parseFloat((new Date().getTime()) - (new Date(singTime).getTime()))/(1000*60*60*24)).toFixed(2);
        if (uploadSignTime < 0) {
           throw '签收时间不能晚于当前时间';
        }
      }
      if (filse==null || filse=="") {
         throw '请上传签收文件'
      } 
    //获取签收明细数据
      var listLine= common.arrayList();
      var totleQty=0;
      for (var i = 0; i < detailData.length; i++) {
        var line = detailData[i];
        var signQty=line.sign_qty+line.this_qty;
        if(signQty>line.qty){
           throw '签收总数量不能大于出库数量'
        }
        totleQty+=signQty;
        var lineMap =common.hashMap();
            lineMap.put("sign_qty",signQty);//签收数量
            lineMap.put("product_code",line.product_code);//料号
            lineMap.put("product_name",line.product_name);//货物名称
            //lineMap.put("loading_result_id",line.id);//物料id
         $.queryService.createUpdate("tm_loading_result_line").set(lineMap).eq("id",line.id).update();
            lineMap.put("result_line_id",line.id);//物料id
            lineMap.put("this_qty",line.this_qty);//本次签收数量
            listLine.add(lineMap);
      }
     
    //更新头表回单表信息
    var handMap = common.hashMap();
        handMap.put("sign_time",singTime);
        handMap.put("sign_qty",totleQty);
        handMap.put("sign_status",headData.sign_status);//签收状态
        if(totleQty<rows.get(0).pod_count){
            handMap.put("pod_status","部分签收");//部分签收
        }else{
            handMap.put("pod_status","全部签收");//全部签收
        }
        handMap.put("sign_remark",headData.remark);//备注
        handMap.put("file",filse);//文件
      $.queryService.createUpdate("tm_lw_pod").set(handMap).eq("id",rows.get(0).id).update();
     //====记录签收记录=========
      handMap.put("out_bond_no",rows.get(0).pod_no);
      handMap.put("out_bond_id",rows.get(0).id);
      logger.info("listLine==========="+listLine.size())
      common.tbu_sign_event_log ($, handMap, "明细签收", listLine);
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
* 查询记录表中间,并恢复已经得签收的数据
* @param $
* @auth hss 20250121
*/
actions.tbu_pod_sign_middle_delete = function($, namespace, request, response) {
  logger.info("===================开始执行》删除========================")
  var queryService = $.getQueryService()
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  var rows = aux.rows;
  logger.info("============aux============" + common.toJson(rows))

  //===循环查询记录====
  rows.forEach(function(row){
       //查询出库下托盘物料明细，同时更新头上签收数据
       var middleList=$.queryService.select("tm_sign_middle_relation").eq("shipment_status_id",row.id).findAll();
       if(middleList.size()>0){

          middleList.forEach(function(aux){
            var liens=$.queryService.select("tm_loading_result_line").eq("id",aux.result_line_id).find()
            var  qtys = liens.sign_qty-aux.qty;
            if(qtys<0){qtys=0}
              $.queryService.createUpdate("tm_loading_result_line").set("sign_qty",qtys).eq("id",aux.result_line_id).update();
          }) 
       }
       var map =common.hashMap();
       var podLits=$.queryService.select("tm_lw_pod").eq("id",row.out_bond_id).findAll()
       var totleQty = podLits.get(0).sign_qty-row.sign_qty;
           totleQty = totleQty<0?0:totleQty
           map.put("sign_qty",totleQty);//签收数量
       if(totleQty==0 || totleQty<0){
           //TODO 待确认
           map.put("sign_status",null);
           map.put("pod_status",null);
           map.put("sign_time",null);
           map.put("file",null);
       }else{
           map.put("pod_status","部分签收");
       }
       //还原主表的签收数据
       $.queryService.createUpdate("tm_lw_pod").set(map).eq("id",row.out_bond_id).update();
       //删除关系表
       $.queryService.delete('tm_ie_shipmentstatus').eq("id", row.id).execute();
  });
 
  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success")
}


  //写入签收记录表相关信息
  common.tbu_sign_event_log = function($, row, type, detalList) {
    var logMap = common.hashMap();
        logMap.put("out_bond_id",row.out_bond_id);//id
        logMap.put("out_bond_no",row.out_bond_no);//出库单号
        logMap.put("sign_time",row.sign_time);//签收时间
        logMap.put("sign_status",row.sign_status);//签收状态
        logMap.put("sign_qty",row.sign_qty);//签收数量
        logMap.put("sign_type",type);//签收类型
        logMap.put("files",row.file);//文件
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