function logmsg(msg) {
    common.getLogger("****************tm_user_interface.js****************").info(msg);
}
/*新增用户*/
httpHandlers.otmGlUserSave = function($, httpRequest, httpResponse) {
    logmsg("========tm_user_save===开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_map = common.fromJson(bodyJson)
    logmsg("=========json_map==========" + json_map)

    //构造日志map
    var data = common.hashMap();
    var interface_log_map = common.hashMap();
    try {
        // 校验接收的数据的条数
        if (common.isNullOrEmpty(json_map)) {
            throw '未接收到数据'
        }
        var userid = json_map.get("userid");  //拼音简写
        var empno = json_map.get("empno");  //工号
        var name = json_map.get("name");  //姓名
        var groupid = json_map.get("groupid");  //部门id
        var company = json_map.get("company");  //公司代码  TS/TSA
        var mail = json_map.get("mail");  //邮箱地址
        var status = json_map.get("status");  //入职离职状态  0=离职，1=在职
        logmsg("=========userid=======1===" + userid)
        logmsg("=========name=======1===" + name)

        userid = common.isNullOrEmpty(userid) ? userid : userid.toString().replaceAll("\"", "");
        empno = common.isNullOrEmpty(empno) ? empno : empno.toString().replaceAll("\"", "");
        name = common.isNullOrEmpty(name) ? name : name.toString().replaceAll("\"", "");
        name = common.isNullOrEmpty(name) ? userid : name;
        mail = common.isNullOrEmpty(mail) ? mail : mail.toString().replaceAll("\"", "");
        logmsg("=========userid=======2===" + userid)
        logmsg("=========name=======2===" + name)

        if (common.isNullOrEmpty(empno)) {
            throw '工号empno不能为空'
        }
        var userCheck = $.queryService.select("user").eq("username",empno).findAll();
        logmsg("===查询结果为"+userCheck.length)
        // 1、处理用户表
        if (userCheck.length <= 0) {
            if (common.isNullOrEmpty(mail)) {
                throw '邮箱mail不能为空'
            }
            var map=common.hashMap()
            map.put("user_xid",empno)
            map.put("user_gid",'DEFAULT.'+empno)
            map.put("username",empno)
            map.put("common_name",name)
            map.put("email",mail)
            map.put("default_role_gid",'DEFAULT.LOGISTICS')
            map.put("password",empno+"123")
            map.put("activation_state",0)
            logmsg("---要插入的数据为"+common.toJson(map))
            $.queryService.insert("user", map)
        }else{
           //存在的用户更新name和邮箱
           userCheck[0].put("common_name",name)
           userCheck[0].put("email",mail)
           $.queryService.update("user", userCheck[0])
        }

        // 处理枚举字典表
        var choiceCheck = $.queryService.select("choice").eq("category","user_id").eq("value","DEFAULT."+empno).findAll();
        if (choiceCheck.length <= 0 && !common.isNullOrEmpty(name)) {
            var insertChoiceMap = common.hashMap();
            insertChoiceMap.put("category","user_id");
            insertChoiceMap.put("value","DEFAULT."+empno);
            insertChoiceMap.put("label",name);
            $.queryService.insert("choice",insertChoiceMap);
        }

        interface_log_map.put("interface_status","10");	//接口状态-正常
        data.put("bizmsg", '成功');
        data.put("bizcode", 10000);
        var response_data = common.toJson(data)
        logmsg("=========json=========" + response_data);
    } catch (e) {
        data.put("bizmsg", e);
        data.put("bizcode", 500);
        var response_data = common.toJson(data)
        logmsg("======catch===json=========" + response_data);
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }
    //插入日志表2
    try {
        interface_log_map.put("interface_code","tmUserSave");	//接口代码
        interface_log_map.put("interface_name","单点登录用户新增接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","单点登录");	//外部系统
        interface_log_map.put("interface_way","接收");	//接口方式
        interface_log_map.put("request_data",bodyJson);	//请求报文
        interface_log_map.put("response_data",response_data);	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    } catch (e) {
        logmsg("==========tmUserSave====日志表插入失败，请稍后重试====" + e)
    }
    logmsg("==========otmGlUserSave====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(response_data);
}
/*删除用户*/
httpHandlers.otmGlUserDelete = function($, httpRequest, httpResponse) {
    logmsg("========tmUserDelete===开始====")
    //1、接收body
    var bodyJson = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8)
    logmsg("=========bodyJson1==========" + bodyJson)
    bodyJson = java.net.URLDecoder.decode(bodyJson, "UTF-8")
    logmsg("=========bodyJson2==========" + bodyJson)
    var json_map = common.fromJson(bodyJson)
    logmsg("=========json_map==========" + json_map)

    //构造日志map
    var data = common.hashMap();
    var interface_log_map = common.hashMap();
    try {
        // 校验接收的数据的条数
        if (common.isNullOrEmpty(json_map)) {
            throw '未接收到数据'
        }

        var userid = json_map.get("userid")
        var empno = json_map.get("empno")

        userid = common.isNullOrEmpty(userid) ? userid : userid.toString().replaceAll("\"", "");
        empno = common.isNullOrEmpty(empno) ? empno : empno.toString().replaceAll("\"", "");

        if (common.isNullOrEmpty(empno)) {
            throw 'empno不能为空'
        }

        var userCheck = $.queryService.select("user").eq("username",empno).findAll();

        if (userCheck.length <= 0) {
            throw '根据empno['+ empno +']查询不到用户数据，无法删除'
        }else {
            var aim_user=userCheck[0]
            aim_user.put("expiration_time",common.now())
            $.queryService.update("user",aim_user,"expiration_time");
        }

        interface_log_map.put("interface_status","10");	//接口状态-正常
        data.put("bizmsg", '成功');
        data.put("bizcode", 10000);
        var response_data = common.toJson(data)
        logmsg("=========json=========" + response_data);
    } catch (e) {
        //构造返回数据
        data.put("bizmsg", e);
        data.put("bizcode", 500);
        var response_data = common.toJson(data)
        logmsg("======catch===json=========" + response_data);
        interface_log_map.put("error_message",e);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }

    //插入日志表2
    try {
        interface_log_map.put("interface_code","tmUserDelete");	//接口代码
        interface_log_map.put("interface_name","单点登录用户删除接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","单点登录");	//外部系统
        interface_log_map.put("interface_way","接收");	//接口方式
        interface_log_map.put("request_data",bodyJson);	//请求报文
        interface_log_map.put("response_data",response_data);	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
    } catch (e) {
        logmsg("==========tmUserDelete====日志表插入失败，请稍后重试====" + e)
    }
    logmsg("==========otmGlUserDelete====结束====")
    httpResponse.addHeader('Content-Type', 'application/json')
    httpResponse.writer.print(response_data);
}