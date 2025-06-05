//初始时获取运单信息
mobileActions.getShipmentOrders = function ($, request,  response) {
    logger.info("=========getShipmentOrders========");
    var row = request.getBody();//获取参数信息
    var args = row.args;
    var pageNums = (args.pageNum-1);//分页
    //获取查询条件
    var searchL = row.args.restrictions;
    logger.info("=========args========"+args);    
    logger.info("=========手机号========"+$.extId+"==="+$.userName);

    var selectSql = $.queryService.select('tm_shipment').in('confirm_status', "NEW,CONFIRM_FAIL,CANCEL");

   //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, selectSql, "tm_shipment");
    //==判断是否是司机登录===
    if(!common.isNullOrEmpty($.extId) && !common.isNullOrEmpty($.userName)){
        if($.userName=="DEFAULT.CARRIER_ADMIN"){
           returnSql = returnSql.eq("driver_tel",$.extId);
        }
    }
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


//运单--进度更新--派车、已到厂、仓库已发货、进港(到目的地)
mobileActions.getMassShipmentTruckList = function($, request, response) {
   var body = request.getBody();//获取参数信息  
   var rows =body.aux.rows;//运单数据
   var aux =body.aux.aux;//车辆数据
   var list = common.arrayList();
    list.add(rows);
    //时间转换
    if(!common.isNullOrEmpty(aux.local_etd)){
      aux.local_etd =  common.parseDateTime(aux.local_etd, 'yyyy-MM-dd HH:mm:ss');
    }
    //已提空箱
    if(!common.isNullOrEmpty(aux.empty_container_finish_time)){
      aux.empty_container_finish_time =  common.parseDateTime(aux.empty_container_finish_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //已到厂时间
    if(!common.isNullOrEmpty(aux.actual_arrival_factory_time)){
      aux.actual_arrival_factory_time =  common.parseDateTime(aux.actual_arrival_factory_time, 'yyyy-MM-dd HH:mm:ss');
    }
    //仓库到货时间
    if(!common.isNullOrEmpty(aux.local_atd)){
      aux.local_atd =  common.parseDateTime(aux.local_atd, 'yyyy-MM-dd HH:mm:ss');
    }
    //进港时间
    if(!common.isNullOrEmpty(aux.local_ata)){
      aux.local_ata =  common.parseDateTime(aux.local_ata, 'yyyy-MM-dd HH:mm:ss');
    }
   logger.info("aux.early_pickup_date====="+typeof aux.local_etd)
   //调用运单更新公共方法
   common.tm_sp_update_progress($,rows,aux,"manual")
   
   //返回参数
  var map = common.hashMap();
  map.put("messageType","success");
  response.data = map;
  response.message = 'success';
}