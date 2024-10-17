function logmsg(msg) {
    common.getLogger("**********crm_api.js**********").info(msg);
}

/**
 *
 * 国内大表格路线汇总价格同步
 * 按需调用（有数据新增或更新场景）
 * 定时任务调用每天有新增或更新推送Salesforce Rest API 推送国内大表格路线汇总价格
 */
tasks.domestic_large_tables_api = function($, taskContext, args){
    var domestic_large_tables_list1=$.queryService.select("domestic_large_tables_sf").findAll();
    logmsg("======get_domestic_large_tables_information======" + domestic_large_tables_list1.length);
    var pageNo=Math.ceil(domestic_large_tables_list1.length/1000)
    logmsg("=====pageNo=======" + pageNo);
    for (var k = 0; k < pageNo; k++){
        var domestic_large_tables_list=$.queryService.select("domestic_large_tables_sf").orderBy("insert_date", "DESC").find(k,1000);
        var crm_json_data = common.arrayList();
        for (var i = 0; i < domestic_large_tables_list.length; i++) {
            var crm_map = common.hashMap();
            crm_map.put('TMS_Name',domestic_large_tables_list[i].tms_name);
            crm_map.put('StartCity',domestic_large_tables_list[i].start_city);
            crm_map.put('EndCity', domestic_large_tables_list[i].end_city);
            crm_map.put('Supplier',domestic_large_tables_list[i].supplier);
            crm_map.put('4M2',domestic_large_tables_list[i].tms_4m2);
            crm_map.put("6M8",domestic_large_tables_list[i].tms_6m8);
            crm_map.put('9M6',domestic_large_tables_list[i].tms_9m6);
            crm_map.put('13M',domestic_large_tables_list[i].tms_13m);
            crm_map.put('17M5',domestic_large_tables_list[i].tms_17m5);
            crm_map.put('13M75',domestic_large_tables_list[i].tms_13m75);
            crm_map.put('StartDate',domestic_large_tables_list[i].start_date);
            crm_map.put('EndDate',domestic_large_tables_list[i].end_date);
            crm_map.put('Status',domestic_large_tables_list[i].status);
            crm_map.put('TMS_ID',domestic_large_tables_list[i].tms_id);
            crm_json_data.add(crm_map)
        }
        logmsg("======get_domestic_large_tables_information1======" + domestic_large_tables_list.length);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'domestic_large_tables_information',crm_json_data);
        logmsg("the get_domestic_large_tables_information is " + returnToken);
        var json = JSON.parse(returnToken);
        logmsg("the json is " + json);
        var interface_log_map = common.hashMap();
        if (json[0].code=="200"){
            interface_log_map.put("interface_status","10");	//接口状态-正常

        }else{
            interface_log_map.put("error_message",json[0].message);	//异常信息
            interface_log_map.put("interface_status","20");	//接口状态-异常
        }
        //插入接口日志记录
        interface_log_map.put("interface_code","domestic_large_tables_information");	//接口代码
        interface_log_map.put("interface_name","国内大表格路线汇总价格同步接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","crm");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",common.toJson(crm_json_data));	//请求报文
        interface_log_map.put("response_data",returnToken);	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
    }
}

common.domestic_large_tables_request = function($,datas){
    logmsg("=======domestic_large_tables_information=======" + datas)
    var json_data = common.arrayList();
    logmsg("==================国内大表格路线汇总价格同步==========开始======")
    logmsg("-----------domestic_large_tables_list---------"+ common.toJson(datas))
    datas.forEach(function(data){
        var crm_map = common.hashMap()
        crm_map.put('TMS_Name',data["TMS_Name"]);
        crm_map.put('StartCity',data["StartCity"]);
        crm_map.put('EndCity',data["EndCity"]);
        crm_map.put('Supplier',data["Supplier"]);
        crm_map.put('4M2',data["4M2"]);
        crm_map.put("6M8",data["6M8"]);
        crm_map.put('9M6',data["9M6"]);
        crm_map.put('13M',data["13M"]);
        crm_map.put('17M5',data["17M5"]);
        crm_map.put('13M75',data["13M75"]);
        crm_map.put('StartDate',data["StartDate"]);
        crm_map.put('EndDate',data["EndDate"]);
        crm_map.put('Status',data["Status"]);
        crm_map.put('TMS_ID',data["TMS_ID"]);
        json_data.add(crm_map)
    })
    logmsg("=====国内大表格路线汇总价格同步========" + json_data)
    var c_map = common.hashMap()
    c_map.put('infos',json_data)
    var json = common.toJson(c_map)
    logmsg("====json转换=======" + json)
    return json
}
