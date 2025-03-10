/**
* 国际组件运输订单导入
* 描述: 1、国际组件运输订单导入, 根据导入车辆数判断生成的订单。只有新增，无修改。
* @param $
* @auth hss 20250310
*/
actions.tm_cmbu_oversea_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国际组件运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
    var insertList = common.arrayList();//插入数据
     for (var i = 0; i < rows.length; i++) {
        var number = i+2;
        var row=rows[i].header //头数据
        if(row.vehicle_demand<=0){
           var args= [number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.vehicle_demand", args, "默认内容");                   
        }
        
        if(row.order_type!="国际组件" && row.order_type!="国际料件"){
            var args= [number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.order_type", args, "默认内容");                   
        }
        //根据车辆需求数生成订单数量
        for(var j=0 ;j < row.vehicle_demand; j++){
            var map = common.hashMap();
            map.putAll(row)
            insertList.add(map)
        }
     }
          
     $.queryService.batchInsert("tm_order_release",insertList);  
}


/**
* 国内组件运输订单导入
* 描述: 1、国际组件运输订单导入, 根据导入车辆数判断生成的订单。只有新增，无修改。
* @param $
* @auth hss 20250310
*/
actions.tm_cmbu_inland_order_release_import_ac = function ($, namespace, request, response) {
    logger.info("===================开始执行》国内组件运输订单导入=======================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    //对数据进行循环操作
    var insertList = common.arrayList();//插入数据
     for (var i = 0; i < rows.length; i++) {
        var number = i+2;
        var row=rows[i].header //头数据
        if(row.vehicle_demand<=0){
           var args= [number];
           throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_oversea_order_release_import_ac.vehicle_demand", args, "默认内容");                   
        }
        
        if(row.order_type!="国内组件" && row.order_type!="国内料件"){
            var args= [number];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_cmbu_inland_order_release_import_ac.order_type", args, "默认内容");                   
        }
        //根据车辆需求数生成订单数量
        for(var j=0 ;j < row.vehicle_demand; j++){
            var map = common.hashMap();
            map.putAll(row)
            insertList.add(map)
        }
     }
          
     $.queryService.batchInsert("tm_order_release",insertList);  
}
