//初始时获取基础订单信息--订舱委托
mobileActions.getBookingOrder = function ($, request,  response) {
    logger.info("=========getBookingOrder========");
    var row = request.getBody();//获取参数信息
    var searchL = row.args.restrictions;
    
    var selectSql = $.queryService.select('tm_order_base').ne('booking_status', "unbooking").isNotNull("carrier")
                                                    .eq("booking_status","booking_commission");

     logger.info("=========selectSql========"+selectSql);                                              
   //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, selectSql);
    var bookList =returnSql.findAll();
   //返回参数
   var map = common.hashMap();
       map.put("datas",bookList);
    response.data = map;
    response.message = 'success'
  }

//初始时获取基础订单明细数据
mobileActions.getBookingOrderLine = function ($, request,  response) {
    logger.info("=========getBookingOrderLine========");
    var row = request.getBody();//获取参数信息  
    var orderBaseId = row.args.orderId;
    var lineList = $.queryService.select('tm_order_base_line_query').eq('order_base_id', orderBaseId).findAll();;

     logger.info("=========lineList========"+lineList.size());                                              

   //返回参数
   var map = common.hashMap();
       map.put("datas",lineList);
    response.data = map;
    response.message = 'success'
}


//初始时获取基础订单所有节点
mobileActions.getBookingOrderBlEvent = function ($, request,  response) {
    logger.info("=========getBookingOrderBlEvent========");
    var row = request.getBody();//获取参数信息  
    var orderBaseId = row.args.orderId;
    var eventList = $.queryService.select('tm_bl_event').eq('order_base_id', orderBaseId).findAll();;

     logger.info("=========eventList========"+eventList.size());                                              
   //返回参数
   var map = common.hashMap();
       map.put("datas",eventList);
    response.data = map;
    response.message = 'success'
}


  /* 传输的查询list: searchList; sql语句; 注意sql必须是不带find、findAll的, 便于拼接
   *公共查询方法
   */
  common.appSearch =function ($, searchList, sql){
    if(!common.isNullOrEmpty(searchList)){
        searchList.forEach(function(aux){
            if(aux.type=='like'){
                sql = sql.and(""+aux.field+" "+aux.type+" '%" +aux.value+'%'+"'")
            }
        })
    }
    return sql;
  }