function logmsg(msg){
    common.getLogger("********organization_information_interface.js********").info(msg);
}
/**
 * 组织信息接口定时获取erp组织信息数据
 * 作为tms结算公司基础数据
 * 如果有新增则插入数据表
 * */
tasks.get_organization_information = function($) {
    // 记录获取汇率信息日志的开始
    logmsg("==================get_organization_information==========开始======");

    try {
        var interface_log_map = common.hashMap();
        var insert_organization_information_list=common.arrayList();
        var erp_data_map = common.hashMap();
        logmsg("-----组装的参数为----" + erp_data_map);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "organization_information", erp_data_map);
        // 记录第1页汇率信息的查询结果
        logmsg("-----接口返回结果为-----" + returnToken);
        if (!returnToken) {
            logmsg("Error: returnToken is null or undefined");
            return;
        }
        var datas = JSON.parse(returnToken).data
        if (JSON.parse(returnToken).bizcode == 10000) {
            // 遍历返回的物料数据
            datas.forEach(function (data) {
                var md_clearing_company=$.queryService.select("md_clearing_company").eq("code",data.code).findAll();
                //查找系统中是否存在该物料
                if(md_clearing_company.length<=0){
                    var organization_information_map = common.hashMap();
                    organization_information_map.put("erp_id",data.organizationId);
                    organization_information_map.put("name",data.name);
                    organization_information_map.put("code",data.code);
                    organization_information_map.put("data_source","ERP接口");
                    insert_organization_information_list.add(organization_information_map)
                }
            })

            if(insert_organization_information_list.length>0){
                $.queryService.batchInsert("md_clearing_company", insert_organization_information_list);
            }else{
                interface_log_map.put("error_message",returnToken.msg);	//异常信息
                interface_log_map.put("interface_status","20");	//接口状态-异常
            }
        }
        common.insertInterfaceLogCommon ($,"tm_erp_interface_log","organization_information","获取erp组织信息",common.toJson(erp_data_map),JSON.parse(returnToken),"ERP")
    } catch (error) {
        logmsg("Error in get_exchange_rate: " + error.message);
    }
}
common.get_organization_information_request = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var erp_map = common.hashMap()
        json_data.add(erp_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}