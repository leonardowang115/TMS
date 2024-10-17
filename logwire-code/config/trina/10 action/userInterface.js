function logmsg(msg) {
  common.getLogger("****************userInterface.js****************").info(msg);
}

httpHandlers.otmGlUserSave = function($, httpRequest, httpResponse) {
  logmsg("========otmGlUserSave===开始====")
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
    if (scpapiListIsNullOrEmpty(json_map)) {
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

    userid = _isNullOrEmpty(userid) ? userid : userid.toString().replaceAll("\"", "");
    empno = _isNullOrEmpty(empno) ? empno : empno.toString().replaceAll("\"", "");
    name = _isNullOrEmpty(name) ? name : name.toString().replaceAll("\"", "");
    name = _isNullOrEmpty(name) ? userid : name;
    groupid = _isNullOrEmpty(groupid) ? groupid : groupid.toString().replaceAll("\"", "");
    company = _isNullOrEmpty(company) ? company : company.toString().replaceAll("\"", "");
    mail = _isNullOrEmpty(mail) ? mail : mail.toString().replaceAll("\"", "");
    status = _isNullOrEmpty(status) ? status : status.toString().replaceAll("\"", "");
    logmsg("=========userid=======2===" + userid)
    logmsg("=========name=======2===" + name)

    if (_isNullOrEmpty(empno)) {
      throw '工号empno不能为空'
    }
    var userCheck = $.queryService.select("gl_user").eq("gl_user_xid",empno).findAll();
    // var contact_check_sql = "select * from contact where email_address = '"+ mail +"'";
    // var contact_check = $.queryService.jdbcTemplate.queryForList(contact_check_sql);
    // 1、处理用户表
    if (userCheck.length <= 0) {
      if (_isNullOrEmpty(mail)) {
        throw '邮箱mail不能为空'
      }
      var insert_sql = "INSERT INTO GL_USER "
      +"(GL_USER_GID,"
      +" GL_USER_XID,"
      +" INSERT_USER,"
      +" INSERT_DATE,"
      +" USERNAME,"
      +" DOMAIN_NAME)"
    +" VALUES"
      +"('TRINA."+ empno +"',"
      +" '"+ empno +"',"
      +" 'TRINA.EDI',"
      +" SYSDATE - 1/3,"
      +" '"+ empno +"',"
      +" 'TRINA')";
      logmsg("==========insert_sql=========" + insert_sql);
      $.queryService.jdbcTemplate.update(insert_sql);
    }else {
      var update_sql = "update GL_USER set GL_USER_GID='TRINA."+ empno +"',GL_USER_XID='"+ empno +"',USERNAME='"+ empno +"',UPDATE_USER='TRINA.EDI',UPDATE_DATE=SYSDATE-1/3,expiration_date=null where gl_user_gid='TRINA."+empno+"'";
      logmsg("==========update_sql=========" + update_sql);
      $.queryService.jdbcTemplate.update(update_sql);
    }
    // 处理联系人表
    var update_contact_sql = "update contact set gl_user_gid = 'TRINA."+empno+"'";
    if (!_isNullOrEmpty(mail)) {
      update_contact_sql = update_contact_sql + ",email_address='"+ mail +"'"
    }
    if (!_isNullOrEmpty(name)) {
      update_contact_sql = update_contact_sql + ",last_name='"+ name +"'"
    }
    update_contact_sql = update_contact_sql + "  where contact_gid = 'TRINA."+empno+"'"
    logmsg("==========update_contact_sql=========" + update_contact_sql);
    $.queryService.jdbcTemplate.update(update_contact_sql);

    // 处理枚举字典表
    var choiceCheck = $.queryService.select("choice").eq("category","user_id").eq("value","TRINA."+empno).findAll();
    if (choiceCheck.length <= 0 && !_isNullOrEmpty(name)) {
      var insertChoiceMap = common.hashMap();
      insertChoiceMap.put("category","user_id");
      insertChoiceMap.put("value","TRINA."+empno);
      insertChoiceMap.put("domain_name","TRINA");
      insertChoiceMap.put("label",name);
      $.queryService.insert("choice",insertChoiceMap);
    }else {
      if (!_isNullOrEmpty(name)) {
        $.queryService.createUpdate("choice").eq("category","user_id").eq("value","TRINA."+empno).set("label",name).update();
      }
    }

    // 处理基础数据表
    var basemodelCheck = $.queryService.select("basemodel").eq("query_type","user_email").eq("sou1","TRINA."+empno).findAll();
    if (basemodelCheck.length <= 0 && !_isNullOrEmpty(mail)) {
      var insertBasemodelMap = common.hashMap();
      insertBasemodelMap.put("query_type","user_email");
      insertBasemodelMap.put("sou1","TRINA."+empno);
      insertBasemodelMap.put("des",mail);
      $.queryService.insert("basemodel",insertBasemodelMap);
    }else {
      if (!_isNullOrEmpty(mail)) {
        $.queryService.createUpdate("basemodel").eq("query_type","user_email").eq("sou1","TRINA."+empno).set("des",mail).update();
      }
    }

    interface_log_map.put("interface_status","10");	//接口状态-正常
    data.put("bizmsg", '成功');
    data.put("bizcode", 10000);
    var response_data = common.toJson(data)
    logmsg("=========json=========" + response_data);
    // responseData.setCode("100000");
    // responseData.setMessageType("success");
    // responseData.setMessage("成功");
  } catch (e) {
    //构造返回数据data.put("messageType","F");
    data.put("bizmsg", e);
    data.put("bizcode", 500);
    var response_data = common.toJson(data)
    logmsg("======catch===json=========" + response_data);
    interface_log_map.put("error_message",e);	//异常信息
    interface_log_map.put("interface_status","20");	//接口状态-异常
    // responseData.setCode("500");
    // responseData.setMessageType("fail");
    // responseData.setMessage(e);
  }
  //插入日志表2
  try {
    interface_log_map.put("interface_code","otmGlUserSave");	//接口代码
    interface_log_map.put("interface_name","单点登录用户更新接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","单点登录");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",response_data);	//响应报文
    interface_log_map.put("domain_name","TRINA");	//域名
    $.queryService.insert("interface_log",interface_log_map);
  } catch (e) {
    // responseData.setCode("400");
    // responseData.setMessageType("fail");
    // responseData.setMessage('日志表插入失败，请稍后重试');
    logmsg("==========otmGlUserSave====日志表插入失败，请稍后重试====" + e)
  }
  logmsg("==========otmGlUserSave====结束====")
  httpResponse.addHeader('Content-Type', 'application/json')
  httpResponse.writer.print(response_data);
}

httpHandlers.otmGlUserDelete = function($, httpRequest, httpResponse) {
  logmsg("========otmGlUserDelete===开始====")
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
    if (scpapiListIsNullOrEmpty(json_map)) {
      throw '未接收到数据'
    }

    var userid = json_map.get("userid")
    var empno = json_map.get("empno")
    // var name = _isNullOrEmpty(json_map.get("name"));
    // var groupid = json_map.get("groupid")
    // var company = json_map.get("company")
    // var mail = json_map.get("mail")
    // var status = json_map.get("status")

    userid = _isNullOrEmpty(userid) ? userid : userid.toString().replaceAll("\"", "");
    empno = _isNullOrEmpty(empno) ? empno : empno.toString().replaceAll("\"", "");
    // name = _isNullOrEmpty(name) ? userid : name.toString().replaceAll("\"", "");
    // groupid = _isNullOrEmpty(groupid) ? groupid : groupid.toString().replaceAll("\"", "");
    // company = _isNullOrEmpty(company) ? company : company.toString().replaceAll("\"", "");
    // mail = _isNullOrEmpty(mail) ? mail : mail.toString().replaceAll("\"", "");
    // status = _isNullOrEmpty(status) ? status : status.toString().replaceAll("\"", "");

    if (_isNullOrEmpty(empno)) {
      throw 'empno不能为空'
    }
    // if (_isNullOrEmpty(mail)) {
    //   throw 'mail不能为空'
    // }
    var userCheck = $.queryService.select("gl_user").eq("gl_user_xid",empno).findAll();
    // var contact_check_sql = "select * from contact where email_address = '"+ mail +"'";
    // var contact_check = $.queryService.jdbcTemplate.queryForList(contact_check_sql);

    if (userCheck.length <= 0) {
      throw '根据empno['+ empno +']查询不到用户数据，无法删除'
    }else {
      // var update_sql = "update gl_user set expiration_date = sysdate-1/3 where gl_user_gid = '"+ contact_check[0].gl_user_gid +"'";
      var update_sql = "update gl_user set expiration_date = sysdate-1/3 where gl_user_gid = 'TRINA."+ empno +"'";
      logmsg("==========update_sql=========" + update_sql);
      $.queryService.jdbcTemplate.update(update_sql);
    }

    interface_log_map.put("interface_status","10");	//接口状态-正常
    data.put("bizmsg", '成功');
    data.put("bizcode", 10000);
    var response_data = common.toJson(data)
    logmsg("=========json=========" + response_data);;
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
    interface_log_map.put("interface_code","otmGlUserDelete");	//接口代码
    interface_log_map.put("interface_name","单点登录用户删除接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","单点登录");	//外部系统
    interface_log_map.put("interface_way","接收");	//接口方式
    interface_log_map.put("request_data",bodyJson);	//请求报文
    interface_log_map.put("response_data",common.toJson(responseData));	//响应报文
    interface_log_map.put("domain_name","TRINA");	//域名
    $.queryService.insert("interface_log",interface_log_map);
  } catch (e) {
    // responseData.setCode("400");
    // responseData.setMessageType("fail");
    // responseData.setMessage('日志表插入失败，请稍后重试');
    logmsg("==========otmGlUserDelete====日志表插入失败，请稍后重试====" + e)
  }
  logmsg("==========otmGlUserDelete====结束====")
  httpResponse.addHeader('Content-Type', 'application/json')
  httpResponse.writer.print(response_data);
}
//判断list是否为空
function scpapiListIsNullOrEmpty(list) {
  if (list == null || list.size() <= 0) {
    return true;
  }else {
    return false;
  }
}
