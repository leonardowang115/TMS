/**
* srm导入
* 描述: 1、srm国际支架发货通知单导入
* @param $
* @auth hss 20241120
*/
actions.tm_srm_shipping_advice_import_ac = function ($, namespace, request, response) {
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
                insertMap.put("header",row);//头
                insertMap.put("lines",lineMap);//明细
                logger.info("导入之前的数据为==="+common.toJson(insertMap))
                //查询明细和头数据
                $.queryService.insert("tm_srm_shipping_advice_query", insertMap); 

              //=====导入之后，根据头表信息：项目+批次号, 匹配srm装箱资料表的信息。
              var packDate =$.queryService.select("tm_pack_information_query").eq("project_code", row.project_code)
                                     .eq("batch_no",row.batch_no).isNull("is_already").findAll();
              packDate.forEach(function(aux){
                  aux.put("sale_notices_id",row.id);
                 $.queryService.insert("tm_srm_packing", aux); 
                //查询装箱资料明细数
                var data =$.queryService.select("tm_pack_information_line").eq("pack_information_id", aux.id).findAll();
                $.queryService.batchInsert("tm_srm_packing_line", data); //插入明细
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
actions.add_packing_to_advice = function ($, namespace, request, response) {
    logger.info("=============================添加装箱资料========================")
    var queryService = $.getQueryService();
    var mian = request.body.aux.mian;
    var lines = request.body.aux.lines;
     mian.forEach(function(aux){
        //根据主表的批次+项目，查找装箱资料的数据，进行匹配添加
        lines.forEach(function(row){
              if(aux.project_code==row.project_code  && aux.batch_no==row.batch_no){
                row.put("sale_notices_id",aux.id);                
                $.queryService.insert("tm_srm_packing", row); //插入头表
                //查询装箱资料明细数
               var data =$.queryService.select("tm_pack_information_line").eq("pack_information_id", row.id).findAll();
                $.queryService.batchInsert("tm_srm_packing_line", data); //插入明细
                
                 //==更新原表====
                 $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", aux.id).set("is_already", "Y")
                       .eq("id", row.id).update();
              }
         });
     });
}


/**
* 回退装箱资料
* 描述: 1、srm国际支架取消回退装箱资料
* @param $
* @auth hss 20241120
*/
actions.back_advice_to_packing = function ($, namespace, request, response) {
    logger.info("===================回退装箱资料========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    //===循环处理提交记录====
    rows.forEach(function(row){
        //查询发货通知的装箱明细
        var dataList =$.queryService.select("tm_srm_packing_shipment").eq("sale_notices_id", row.id).find("st__shipment_no");
        dataList.forEach(function(row){
             if(row.srm_shipment_id ==null || row.srm_shipment_id==""){
                var args= [st__shipment_no];
                throw $.getProject().getMessageSourceAccessor().getMessage("response.back_advice_to_packing.repeat", args, "默认内容"); 
             }
           //如果没有生成车次，直接回退; 1、先删除tm_srm_packing_line; 
           $.queryService.delete('tm_srm_packing_line').eq("pack_information_id", row.id).execute();
           //2、更新tm_pack_information表
           $.queryService.createUpdate("tm_pack_information").set("sale_notices_id", null).set("is_already", null)
                     .eq("id", row.id).update();
           //3、在删除tm_srm_packing;
            row.delete();          
        });
      
    });
}