function logmsg(msg) {
    common.getLogger("**********getErpTransactionPathAPI.js**********").info(msg);
}
// 获取erp交易路径
tasks.getErpTransactionPathAPI = function($){
    // 正式环境使用查询
    logmsg("===========taday========" + new Date(new Date().getTime() - 24*60*60*1000));
    //查询七天内运单的pi号码
    var check_shipments_sql = "select ship.attribute2 from (select ship1.attribute2 from shipment ship1 where   ship1.insert_date > trunc(sysdate) - 7 - 1/3 and ship1.parcel_zone = '海外组件' and transaction_path is null  ) ship group by ship.attribute2"
    var check_shipments1 = $.queryService.jdbcTemplate.queryForList(check_shipments_sql);
    logmsg("===========check_shipments1========" + check_shipments1);
    //遍历运单的pi号前五段发送给erp
    for (var i = 0; i < check_shipments1.length; i++) {
        var pomPi = ""//pi号
        var xpathName = ""//交易路径
        var xtedFlag = ""//ERP返回结果3
        var xlcFlag = ""//ERP返回结果4
        var xreturnStatus = ""//ERP返回结果5
        var xfob=""//ERP贸易条款
        var xfactoryFob=""//ERP工厂端贸易条款
        logmsg("============check_shipments1[i].attribute2===========" + check_shipments1[i].attribute2);
        var pi_no_list = check_shipments1[i].attribute2.split("-")
        logmsg("============pi_no_list===========" + pi_no_list);
        var pi_no = ""
        for (var k = 0; k < 5; k++) {
            if (k == 0) {
                pi_no = pi_no + pi_no_list[k]
            }else {
                pi_no = pi_no + '-' + pi_no_list[k]
            }
        }
        logmsg("============pi_no===========" + pi_no);


        var erp_json = common.hashMap();
        erp_json.put('pi_no',pi_no);
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, 'getErpTransactionPathAPI',erp_json);
        logmsg("the erp_ted is " + returnToken);
        var json = JSON.parse(returnToken);
        try {
            var interface_log_map = common.hashMap();

            pomPi=json.data.pomPi;
            xpathName = json.data.xpathName;
            xtedFlag = json.data.xtedFlag;
            xlcFlag =json.data.xlcFlag;
            xfactoryFob=json.data.xfactoryFob;
            xfob=json.data.xfob;
            xreturnStatus = json.data.xreturnStatus;

            logmsg("==========pomPi===========" + pomPi)
            logmsg("==========xpathName===========" + xpathName)
            logmsg("==========xtedFlag===========" + xtedFlag)
            logmsg("==========xlcFlag===========" + xlcFlag)
            logmsg("==========xreturnStatus===========" + xreturnStatus)
            logmsg("==========xfactoryFob===========" + xfactoryFob)
            logmsg("==========xfob===========" + xfob)
            logmsg("返回结果--result------>")
            if (xtedFlag == 'Y') {
                //符合条件，则更新对应运单的交易路径
                var update_shipments_sql = "select ship.shipment_gid,ship.t_actual_cost_currency_gid,ship.attribute3,ship.attribute2,ship.attribute17,ship.transaction_path from shipment ship where ship.attribute2 = '"+ check_shipments1[i].attribute2 +"' and ship.parcel_zone = '海外组件'";
                logmsg("===========update_shipments_sql========" + update_shipments_sql);
                var update_shipments = $.queryService.jdbcTemplate.queryForList(update_shipments_sql);
                logmsg("===========update_shipments========" + update_shipments);
                for (var j = 0; j < update_shipments.length; j++) {
                    var update_sql = "update shipment set transaction_path='"+ xpathName+"',terminal_trade_terms='"+ xfob+"',factory_trade_terms='"+ xfactoryFob+"'  where shipment_gid = '"+ update_shipments[j].shipment_gid +"'";
                    $.queryService.jdbcTemplate.update(update_sql);
                }
            }
            logmsg("==========update_sql===========" + update_sql)

            interface_log_map.put("interface_status", "10");

        } catch(e) {
            interface_log_map.put("error_message",+e);	//异常信息
            interface_log_map.put("interface_status","20");	//接口状态-异常
        }
        //保存接口日志
        interface_log_map.put("interface_code","getErpTransactionPathAPI");	//接口代码
        interface_log_map.put("interface_name","获取erp交易路径");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","erp");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",erp_json);	//请求报文
        interface_log_map.put("response_data",returnToken);	//响应报文
        $.queryService.insert("interface_log",interface_log_map);
    }

}
common.getErpTransactionPath_request = function ($, datas) {
    logmsg("=======组装前的参数为=======" + common.toJson(datas))
    var json_data = common.arrayList();
    datas.forEach(function (data) {
        var erp_map = common.hashMap()
        erp_map.put('pomPi',data.pi_no)
        json_data.add(erp_map)
    })
    var json = common.toJson(json_data[0])
    logmsg("====json转换=======" + json)
    return json;
}