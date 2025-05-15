//初始时获取基础订单信息--订舱委托
mobileActions.getShipmentOrders = function ($, request,  response) {
    logger.info("=========getShipmentOrders========");
    var row = request.getBody();//获取参数信息
    var args = row.args;
    var pageNums = (args.pageNum-1);//分页
    //获取查询条件
    var searchL = row.args.restrictions;
    logger.info("=========args========"+args);    

    var selectSql = $.queryService.select('tm_shipment').in('confirm_status', "NEW,CONFIRM_FAIL,CANCEL");

   //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, selectSql, "tm_shipment");
    var shipmentList;
    if(!common.isNullOrEmpty(searchL)){
        shipmentList =returnSql.findAll();
     }else{
        shipmentList =returnSql.find(pageNums, args.pageSize);
     }
   //返回参数
   var map = common.hashMap();
       map.put("datas", shipmentList);
    response.data = map;
    response.message = 'success'
  }

  //初始时获取运单所有节点状态
mobileActions.getShipmentEvent = function ($, request,  response) {
   logger.info("=========getBookingOrderBlEvent========");
   var row = request.getBody();//获取参数信息  
   var shipmentNo = row.args.shipmentNo;
   var eventList = $.queryService.select('tm_shipment_event').eq('shipment_no', shipmentNo).findAll();;

    logger.info("=========eventList========"+eventList.size());                                              
  //返回参数
  var map = common.hashMap();
      map.put("datas",eventList);
   response.data = map;
   response.message = 'success'
}


//运单--进度更新
mobileActions.getMassShipmentTruckList = function($,namespace, request, response) {
   var rows = request.body.selectedRows;
   var aux = request.body.aux;
   //调用运单更新公共方法
   common.tm_sp_update_progress($,rows,aux,"manual")
   //返回信息
   response.code = "none";
   response.message = "更新成功";
}