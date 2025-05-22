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
