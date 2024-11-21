/**
* srm导入
* 描述: 1、srm国际支架发货通知单导入
* @param $
* @auth hss 20241120
*/
actions.tm_srm_shipping_advice_import_ac = function ($,ns,request, response) {
    logger.info("===================开始执行》srm国际支架发货通知单导入========================")
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logger.info("====11=="+rows)
    //对数据进行循环操作
    for (var i = 0; i < rows.length; i++) {
        var insertMap=common.hashMap();//插入的map构造
        var row=rows[i].header //头数据
        var line=rows[i].lines.rows //明细数据
        var number=i+1;
           //查询头信息是否存
           var shipDate =$.queryService.select("tm_srm_shipping_advice_join").eq("project_code", row.project_code)
                                   .eq("batch_no",row.batch_no).count();   
           
            if(shipDate >0){
                 var args= [number];
                 throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_srm_shipping_advice_import_ac.repeat", args, "默认内容"); 
            } else{
                var lineMap=common.hashMap();//明细map
                lineMap.put("rows",line);
                insertMap.put("header",row);//明细
                insertMap.put("line",lineMap);//头
                logger.info("导入之前的数据为==="+common.toJson(insertMap))
                //查询明细和头数据
                $.queryService.insert("tm_srm_shipping_advice_query", insertMap); 

              //=====导入之后，根据头表信息：项目+批次号, 匹配srm装箱资料表的信息。
              var packDate =$.queryService.select("tm_pack_information_query").eq("project_code", row.project_code)
                                     .eq("batch_no",row.batch_no).isNull("is_already").findAll();
              packDate.forEach(function(aux){
                  aux.put("sale_notices_id",row.id)
                 $.queryService.insert("tm_srm_packing_query", aux); 
                 //==更新原表====
                 $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", row.id).set("is_already", "Y")
                       .eq("project_code", row.project_code).eq("batch_no",row.batch_no).update();
              });                     
            }
           
       }

}


/**
* 添加装箱资料
* 描述: 1、srm国际支架添加装箱资料到发货通知单
* @param $
* @auth hss 20241120
*/
actions.add_packing_to_advice = function ($,ns,request, response) {

}


/**
* 回退装箱资料
* 描述: 1、srm国际支架取消回退装箱资料
* @param $
* @auth hss 20241120
*/
actions.back_advice_to_packing = function ($,ns,request, response) {

}