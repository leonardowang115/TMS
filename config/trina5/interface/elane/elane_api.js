function logmsg(msg){
    common.getLogger("elane_api").info("========" + msg + "========");
}
/**
 * 亿海蓝输出型接口日志保存
 * @param {*} $
 * @param {*} bodyText 报文信息
 * @param {*} result 返回信息
 * @param {*} successState 成功状态
 * @param {*} interfaceCode 接口代码
 * @param {*} interfaceName 接口名称
 * @param {*} productType 亿海蓝产品类型 亿海蓝跟踪系统和电子围栏系统属于不同产品（两套技术体系，两套接口逻辑），导致返回的信息不一致
 */
common.tmElaneOutputInterfaceLog = function($, bodyText, result, successState, interfaceCode, interfaceName, productType){
    var interfaceLogMap = common.hashMap();
    var statusField;
    var statusField2;
    var messageField;
    var messageField2;
    var jsonResult = JSON.parse(result);
    if(productType == "fence"){
        statusField = "status";
        statusField2 = "Status";
        messageField = "msg";
    }else{
        statusField = "state";
        statusField2 = "State";
        messageField = "message";
        messageField2 = "Message";
    }
    if(jsonResult[statusField] == successState || jsonResult[statusField2] == successState){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", common.isNullOrEmpty(jsonResult[messageField])?jsonResult[messageField2]:jsonResult[messageField]);
        interfaceLogMap.put("interface_status", "20");
    }

    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", bodyText);
    interfaceLogMap.put("response_data", result);
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "ELANE");	//外部系统
    interfaceLogMap.put("interface_way", "发起");	//接口方式

    $.queryService.insert("tm_interface_log", interfaceLogMap);
}


/**
 * 定时获取亿蓝海Token
 * 执行频率：0 0 8 * * ?
 */
tasks.tmCreateDailyElaneToken = function($, taskContext, args){
    common.tmGetElaneToken($);
    //common.tmgetElaneToken($, "ship");
    //common.tmgetElaneToken($, "road");
}
tasks.tmCreateDailyElaneToken.transaction = true;//加入事务控制
/**
 * 获取亿海蓝token接口
 * 优先从数据库获取当天的token，没有时接口调用获取token并保存
 * @param {*} type token类型
 */
common.tmGetElaneToken = function($){
    var elaneToken = $.queryService.select("adapter_token").eq("title", "亿海蓝token").find();//查询token数据
    if(common.isNullOrEmpty(elaneToken.token)){
        //为空调用接口重新获取
        var data = common.hashMap();
        data.put("client_id",  $.getStringPreference('elane.client_id', ''));
        data.put("client_secret",  $.getStringPreference('elane.client_secret', ''));
        data.put("grant_type", $.getStringPreference('elane.grant_type', ''));
        var returnToken = $.getSpringBean("AdapterProtocolService").output(null, "elane_token", data);

        returnToken = JSON.parse(returnToken);
        if(returnToken.state == "1"){//调用成功
            elaneToken.put("token", returnToken.access_token);
            $.queryService.update("adapter_token", elaneToken,'token');
        }
    }
    logmsg("the elaneToken is " + elaneToken);
    return elaneToken;
}

/**
 * 亿海蓝输入型接口日志保存
 */
common.tmElaneInputInterfaceLog = function($, resposeText, response, interfaceCode, interfaceName,logname){
    var interfaceLogMap = common.hashMap();

    if(response.code == "200"){//调用成功
        interfaceLogMap.put("interface_status", "10");
    }else{
        //调用失败
        interfaceLogMap.put("error_message", response.message);
        interfaceLogMap.put("interface_status", "20");
    }
    interfaceLogMap.put("interface_code", interfaceCode);
    interfaceLogMap.put("interface_name", interfaceName);
    interfaceLogMap.put("request_data", resposeText);
    interfaceLogMap.put("response_data", common.toJson(response));
    interfaceLogMap.put("interface_type", "HTTP");	//接口类型
    interfaceLogMap.put("external_system", "ELANE");	//外部系统
    interfaceLogMap.put("interface_way", "接收");	//接口方式
    $.queryService.insert("tm_interface_log", interfaceLogMap);
}
