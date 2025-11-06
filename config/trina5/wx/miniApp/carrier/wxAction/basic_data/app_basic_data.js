//获取基础数据船公司信息
mobileActions.getShipownerAll = function ($, request,  response) {
    logger.info("=========getShipownerAll========");
    var row = request.getBody();//获取参数信息  
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('md_shipowner_query');
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql,"md_shipowner_query");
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


//获取基础数据司机信息searchDriverList
mobileActions.getDriverAll = function ($, request,  response) {
    logger.info("=========getDriverAll========");
    var row = request.getBody();//获取参数信息  
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('md_driver_query')
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql,"md_driver_query");
    var shipownerList =returnSql.eq("party_name",row.args.carrier).findAll("id","code","name","tel");
    //组装数据
     shipownerList.forEach(function(aux){
        var maps  = common.hashMap();
            maps.put("value",aux.id);
            maps.put("label",aux.name);
            maps.put("tel",aux.tel);
            list.add(maps)    
        })
     logger.info("=========list========"+list.size());                                              
   //返回参数
   var map = common.hashMap();
       map.put("datas",list);
    response.data = map;
    response.message = 'success'
}



//获取基础数据车辆信息
mobileActions.getVehicleAll = function ($, request,  response) {
    logger.info("=========getVehicleAll========");
    var row = request.getBody();//获取参数信息  
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('md_vehicle_query');
    logger.info("=========进来的参数为========"+row.args.carrier);
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql, "md_vehicle_query");
    var shipownerList =returnSql.eq("party_name",row.args.carrier).findAll("id","code","name");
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


//获取一级异常信息
mobileActions.getLevelAbnormalAll = function ($, request,  response) {
    logger.info("=========getLevelAbnormalAll========");
    var row = request.getBody();//获取参数信息  
    var args = row.args;
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('tm_level_abnorma_query').eq("execute_bu", args.executeBu).eq("sou1",args.orderType);
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql, "tm_level_abnorma_query");
    var shipownerList =returnSql.findAll("id","des");
    //组装数据
     shipownerList.forEach(function(aux){
        var maps  = common.hashMap();
            maps.put("value",aux.des);
            maps.put("label",aux.des);
            list.add(maps)    
        })
     logger.info("=========list========"+list.size());                                              
   //返回参数
   var map = common.hashMap();
       map.put("datas",list);
    response.data = map;
    response.message = 'success'
}



//获取费用明细对应的费用项信息
mobileActions.getAbnormaCostBaseAll = function ($, request,  response) {
    logger.info("=========getAbnormaCostBaseAll========");
    var row = request.getBody();//获取参数信息  
    var args = row.args;
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('tm_abnorma_cost_base_query').eq("execute_bu", args.executeBu);
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql, "tm_abnorma_cost_base_query");
    var shipownerList =returnSql.findAll("id","des");
    //组装数据
     shipownerList.forEach(function(aux){
        var maps  = common.hashMap();
            maps.put("value",aux.des);
            maps.put("label",aux.des);
            list.add(maps)    
        })
     logger.info("=========list========"+list.size());                                              
   //返回参数
   var map = common.hashMap();
       map.put("datas",list);
    response.data = map;
    response.message = 'success'
}


//获取费用明细对应的费用项信息
mobileActions.getCurrencyAll = function ($, request,  response) {
    logger.info("=========getCurrencyAll========");
    var row = request.getBody();//获取参数信息  
    var args = row.args;
    var searchL = row.args.restrictions;
    var list = common.arrayList();
    var shipownerSql = $.queryService.select('rate_currency');
    //调用公共方法返回sql
    var returnSql= common.appSearch($, searchL, shipownerSql, "rate_currency");
    var shipownerList =returnSql.findAll("code","name");
    //组装数据
     shipownerList.forEach(function(aux){
        var maps  = common.hashMap();
            maps.put("value",aux.code);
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
//获取基础数据司机信息searchDriverList
mobileActions.getSafeIndicator = function ($, request,  response) {
    logger.info("=========getSafeIndicator========");
    var row = request.getBody();//获取参数信息
    var datas=$.queryService.select('md_base_data').eq("query_type","SAFETY_REMINDER").findAll()
    //返回参数
    var default_reminder="1. 提箱前请关注箱况，如有破损请及时与车队联系申请换箱;\n" +
        "2. 基地车辆较多，请减速慢行，听从仓库指挥;\n" +
        "3. 行车途中请关注货物安全."
    var map = common.hashMap();
    map.put("text",datas.size()>0?datas[0].des:default_reminder);
    response.data = map;
    response.message = 'success'
}