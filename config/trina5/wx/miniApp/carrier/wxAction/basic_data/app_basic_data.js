//获取基础数据船公司信息
mobileActions.getShipownerAll = function ($, request,  response) {
    logger.info("=========getShipownerAll========");
    var row = request.getBody();//获取参数信息  
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('md_shipowner_query');
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql);
    var shipownerList =returnSql.findAll("id","code","name");
    //组装数据
     shipownerList.forEach(function(aux){
        var maps  = common.hashMap();
            maps.put("value",aux.id);
            maps.put("label",aux.code);
            list.add(maps)    
        })
     logger.info("=========list========"+list.size());                                              
   //返回参数
   var map = common.hashMap();
       map.put("datas",list);
    response.data = map;
    response.message = 'success'
}
