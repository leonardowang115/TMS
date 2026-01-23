function logmsg(msg) {
    common.getLogger("**********sales_process_to_pms_interface.js**********").info(msg);
}
/**
 * 基础订单同步
 *
 */
actions.sales_process_to_pms_interface = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------");
    var rows = JSON.parse(jsonData);
    var sales_process_to_pms_interface_list = common.arrayList();
    var inOrderListCount=0
    logmsg("-----------rows---------");
    var inOrderList = $.queryService.select("to_pms_sales_process").eq("project_code", rows.projectNumber).eq("batch_no",rows.batch).find(rows.pageNo - 1, rows.pageSize);
    inOrderListCount = $.queryService.select("to_pms_sales_process").eq("project_code", rows.projectNumber).eq("batch_no",rows.batch).count();
    logmsg("-----------inOrderList---------"+inOrderListCount);
    var shipStatus;

    inOrderList.forEach(function(item){
        var map = common.hashMap();
        map.put("region", item.sales_area);             // 区域
        map.put("projectNumber", item.project_code);    // 项目编号
        map.put("projectName", item.project_name);      // 项目名称
        map.put("productType", item.module_type);       // 产品类型
        map.put("batch", item.batch_no);                // 批次
        map.put("itemCode", item.product_name);         // 料号
        map.put("planQty", item.sli_qty);                   // 计划发运数量
        map.put("wp", item.total_mw);                   // 项目容量
        map.put("incoterms", item.inco_term);           // 贸易条款
        map.put("planFob", item.m_etd);                 // 起运港日期
        map.put("planCif", item.m_eta);                 // 到岸港日期
        map.put("actCif", item.m_atd);                  // 实际起运港日期
        map.put("actDaf", item.m_ata);                  // 实际到岸港日期
        map.put("actShipCount", item.sli_qty);            // 实际发运数量
        map.put("actFob", item.local_atd);                  // 实际发运时间
        map.put("actSignDate", item.local_ata);             // 实际签收日期
        if(item.order_type === "国内支架"){
            map.put("linkCode", item.shipment_no);
            map.put("containerNumber", item.truck_no);
        }else{
            map.put("linkCode", item.bl_no);
            map.put("containerNumber", item.packing_list_no);
        }
        shipStatus = null; // 初始化物流状态

        if (item.order_type === "国内支架") {
            var shipment = $.queryService.select("tm_shipment_query").eq("shipment_no", item.shipment_no).find();
            if (shipment && shipment.whether_subscribed === '1') {
                shipStatus = common.tm_get_tbu_node_data($, shipment);
            }
        } else if (item.order_type == "国际支架") {
            var ob = $.queryService.select("tm_tbu_oversea_order_base_query").eq("bl_no", item.bl_no).find();
            if (ob && ob.whether_subscribed == '1') {
                logmsg("-----------ob.query_url--------"+ob.query_url);
                shipStatus = ob.query_url;
                if(common.isNullOrEmpty(ob.query_url)){
                    var paramMap=common.hashMap()
                    paramMap.put("pageType",1)
                    paramMap.put("queryId",ob.query_id)
                    logmsg("-----------ob.query_id--------"+ob.query_id);
                    //调用获取单票地图接口
                    var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_ocean_map", paramMap);
                    subscribeResult = JSON.parse(subscribeResult);
                    if(subscribeResult.status=='0'){
                        //获取成功
                        shipStatus=subscribeResult.data
                        ob.query_url=subscribeResult.data
                        $.queryService.update("tm_order_base", ob, "query_url")
                    }else{
                        throw subscribeResult.msg
                    }
                    logmsg("----------shipStatus--------"+shipStatus);
                }
            }
        }

        map.put("shipStatus", shipStatus); // 物流状态
        sales_process_to_pms_interface_list.add(map);
    });

    // 直接返回数据，避免嵌套的date结构
    var result_map=common.hashMap()
    result_map.put("code",200)
    result_map.put("message","success")
    result_map.put("data",sales_process_to_pms_interface_list)
    result_map.put("total",inOrderListCount)
    response.data=result_map;
    // response.data = sales_process_to_pms_interface_list
     response.code ="200";
    // response.total =inOrderListCount;
     response.message ="success";


    common.insertInterfaceLogCommon($, "tm_interface_log", "sales_process_to_pms_interface", "销售过程", jsonData, response, "PMS");
};

common.tm_get_tbu_node_data=function ($,row){
    var road_map =  common.get_preference($,'elane.road_map', '');
    var tenant_id =  common.get_preference($,'elane.tenant_id', '');
    var url=road_map+"?queryid="+row.query_id+"&tenantid="+tenant_id
    return url;
}