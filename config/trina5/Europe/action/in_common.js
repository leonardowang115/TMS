// excel导入记录主表数据
common.import_head = function ($, import_type, file_code, file_name) {
    var importNew = common.hashMap();//导入记录主表map
    importNew.import_type = import_type;
    importNew.file_name = file_name;
    importNew.file_code = file_name + "=" + file_code;
    $.doInNewTransactionWithoutResult(function (status) {
        $.queryService.insert("in_import", importNew);// 插入导入记录主表数据
    }, 3000);
    return importNew;
}

// excel导入记录明细表数据
common.import_line = function ($, import_id, excel_row, bill_no, lineErrorMsg) {
    var importLineNew = common.hashMap();//导入记录明细map
    importLineNew.import_id = import_id;
    importLineNew.excel_row = excel_row;
    importLineNew.bill_no = bill_no;
    if (!lineErrorMsg || lineErrorMsg == "") {
        importLineNew.import_status = "SUCCESS";
    }
    else {
        importLineNew.import_status = "FAIL";
    }
    importLineNew.message = lineErrorMsg;
    return importLineNew;
}

// 日期转字符
common.dateFormart = function (date, type) {
    if (date) {
        var now = new Date(date);
        type = type.toLowerCase();
        var year = now.getFullYear();
        var month = (now.getMonth() + 1 < 10 ? "0" + (now.getMonth() + 1) : now.getMonth() + 1);
        var day = (now.getDate() < 10 ? "0" + now.getDate() : now.getDate());
        var hour = (now.getHours() < 10 ? "0" + now.getHours() : now.getHours());
        var minute = (now.getMinutes() < 10 ? "0" + now.getMinutes() : now.getMinutes());
        var second = (now.getSeconds() < 10 ? "0" + now.getSeconds() : now.getSeconds());
        return type.replace("yyyy", year).replace("mm", month).replace("dd", day).replace("hh", hour).replace("mi", minute).replace("ss", second);
    } else {
        return date;
    }
}

// 获取首选项值
common.get_preference = function ($, key, defeult_value) {
    // $.getStringPreference失效，直接从数据库查数据
    var row = $.queryService.select("preference").eq("key", key).find(); // 查询数据
    if (row) {
        return row.value;
    } else {
        return defeult_value
    }
}

// 信息国际化翻译方法
common.messageTransport = function ($, messageCode, defaultMessage) {
    return $.getProject().getMessageSourceAccessor().getMessage(messageCode, defaultMessage);
}

// 信息国际化翻译方法（带参数）
common.messageTransportArgs = function ($, messageCode, defaultMessage, args) {
    if (args) {
        return $.getProject().getMessageSourceAccessor().getMessage(messageCode, args, defaultMessage);
    }
    else {
        return $.getProject().getMessageSourceAccessor().getMessage(messageCode, defaultMessage);
    }
    // 示例：common.messageTransportArgs($, "message.a1","导入完成，总共{0} 条,成功{1} 条,失败 {2} 条,失败原因:{3}", [arg1,arg2,arg3,arg4]);
}

// 记录adapter日志
common.insert_interface_log = function ($, code, type, status, error_type, request_data, response_data, error_data, biz_key) {
    var logMap = common.hashMap();
    logMap.code = code;
    logMap.type = type;
    logMap.status = status;
    logMap.count = 1;
    logMap.details_count = 1;
    if (status == "ERROR") {
        logMap.error_count = 1;
        logMap.details_error_count = 1;
    } else {
        logMap.error_count = 0;
        logMap.details_error_count = 0;
    }
    logMap.max_retry_count = 1;
    logMap.retry_count = 1;
    $.queryService.insert("adapter_log", logMap); // 插入数据
    var logLineMap = common.hashMap();
    logLineMap.log = logMap.id;
    logLineMap.error_type = error_type || "";
    if (status == "ERROR") {
        logLineMap.error_count = 1;
    } else {
        logLineMap.error_count = 0;
    }
    logLineMap.request_data = request_data;
    logLineMap.response_data = response_data;
    logLineMap.error_data = error_data || "";
    logLineMap.biz_key = biz_key;
    $.queryService.insert("adapter_log_line", logLineMap); // 插入数据
}

// PI截取
common.get_customer_pi_real = function (customer_pi) {
    var _index0, _index1, _index2, _index4, customer_pi_real;
    var _index0 = customer_pi.indexOf('-');
    if (_index0 > -1) {
        _index1 = customer_pi.indexOf('-', _index0 + 1);
        if (_index1 > -1) {
            _index2 = customer_pi.indexOf('-', _index1 + 1);
            if (_index2 > -1) {
                _index3 = customer_pi.indexOf('-', _index2 + 1);
                if (_index3 > -1) {
                    _index4 = customer_pi.indexOf('-', _index3 + 1);
                    if (_index4 > -1) {
                        customer_pi_real = customer_pi.substring(0, _index4);
                    }
                    else {
                        customer_pi_real = customer_pi.substring(0);
                    }
                }
                else {
                    customer_pi_real = customer_pi.substring(0);
                }
            }
            else {
                customer_pi_real = customer_pi.substring(0);
            }
        }
        else {
            customer_pi_real = customer_pi.substring(0);
        }
    }
    else {
        customer_pi_real = customer_pi;
    }
    return customer_pi_real;
}

// 根据名称获取承运商基础数据
common.get_agent_by_name = function ($, agent_name) {
    var agent = common.hashMap();
    if (agent_name) {
        var agent_rows = $.queryService.select("md_party").like("business_area", "欧洲").and("upper(name) like upper('" + agent_name + "%')").findAll(); // 查询欧洲的、名称HIH开头的承运商数据
        if (agent_rows.size() == 1) {
            agent.sucess = true;
            agent.agent_id = agent_rows[0].id;
            agent.agent_name = agent_rows[0].name;
            return agent;
        }
    }
    agent.sucess = false;
    agent.message = common.messageTransportArgs($, "message.get_agent_by_name.agent_check", "货代【{0}】维护出错。", [agent_name]);
    return agent;
}

// 根据名称获取交通港基础数据
common.get_port_by_name = function ($, port_name, port_id) {
    // 取值逻辑
    // 1.本方法在引用国内的海运段运单生产欧洲订单时被调用
    // 2.对交通港名称做预处理：将名称全部转换为大写，取消其中的“TRINA.”字符串
    // 3.根据预处理后的交通港名称，查找【标准流程->基础数据->位置->交通港】基础数据，找到则Id和name取交通港基础数据第一条的ID、NAME，找不到则ID为空，名称使用预处理后的交通港名称。
    var port = common.hashMap()
    var portRows = common.arrayList();
    if (!common.isNullOrEmpty(port_id)) {
      portRows = $.queryService.select("md_port_query").eq("id",port_id).findAll(); //按ID查询
    }
    if (portRows.length <= 0 && !common.isNullOrEmpty(port_name)) {
      port_name = port_name.toString().replace("TRINA.", "");
      portRows = $.queryService.select("md_port_query").eq("name",port_name).findAll(); // 查询数据
      if (portRows.length <= 0) {
        portRows = $.queryService.select("md_port_query").and("upper(name) like '%" + port_name.toUpperCase() + "%'").findAll(); // 查询数据
      }
    }

    if (portRows.length > 0) {
      port.sucess = true;
      port.id = portRows[0].id;
      port.name = portRows[0].name;
      port.type = portRows[0].type;
      port.code = portRows[0].port_code;
    }else {
      port.sucess = false;
      port.name = port_name;
    }
    return port;
}

// 通过url获取文件相关jar包
var Document = Java.type("logwire.web.service.document.Document");
var File = Java.type("java.io.File");
var FileInputStream = Java.type("java.io.FileInputStream");
var ByteArrayOutputStream = Java.type("org.apache.tomcat.util.http.fileupload.ByteArrayOutputStream");
var MimetypesFileTypeMap = Java.type("javax.activation.MimetypesFileTypeMap");
var BASE64Encoder = Java.type("sun.misc.BASE64Encoder");
// // 通过url获取文件，保存文件到服务器，返回符合upload-file格式的文件代码
// common.downloadFileByUrl = function ($, url) {
//     var httpResponse = common.httpRequest.get(url).connectionTimeout(5000).timeout(5000).send();
//     var bytes = httpResponse.bodyBytes();
//     var Document = Java.type("logwire.web.service.document.Document");
//     var content_disposition = httpResponse.header("Content-Disposition");
//     var fileName = "url文件";
//     if (content_disposition) {
//         fileName = content_disposition.split(";")[1].split("=")[1];
//     }
//
//     var document = new Document(fileName, bytes, httpResponse.header("Content-Type"));
//     var code = $.documentService.save(document);
//     return fileName + "=" + code;
// }

// 加密引用相关jar包
var Mac = Java.type("javax.crypto.Mac");
var SecretKeySpec = Java.type("javax.crypto.spec.SecretKeySpec");
var Base64 = Java.type("java.util.Base64");
var StandardCharsets = Java.type("java.nio.charset.StandardCharsets");
var String = Java.type("java.lang.String");
var Locale = Java.type("java.util.Locale");
var SecureRandom = Java.type("java.security.SecureRandom");
var DESKeySpec = Java.type("javax.crypto.spec.DESKeySpec");
var SecretKeyFactory = Java.type("javax.crypto.SecretKeyFactory");
var SecretKey = Java.type("javax.crypto.SecretKey");
var Cipher = Java.type("javax.crypto.Cipher");
var DigestUtils = Java.type("org.apache.commons.codec.digest.DigestUtils");

// HmacSHA1签名加密
common.getSign = function (sign_text, secret) {
    var secretKey_bytes = secret.getBytes(StandardCharsets.UTF_8);
    var secretKey = new SecretKeySpec(secretKey_bytes, "HmacSHA1");
    var mac = Mac.getInstance("HmacSHA1");
    mac.init(secretKey);
    var sign_bytes = sign_text.getBytes(StandardCharsets.UTF_8);
    var sign = mac.doFinal(sign_bytes);
    sign = new String(Base64.getEncoder().encode(sign), StandardCharsets.UTF_8);
    return sign;
}

// MD5签名加密
common.getSignMD5 = function (sign_text) {
    return DigestUtils.md5Hex(sign_text);
}

// 接入用户有效性检查
common.external_interface_check = function ($, interface_code, user, password) {
    var sys_cfg = $.queryService.select("md_system_query").eq("user_name", user).eq("password", password).find(); // 查询数据
    if (!sys_cfg) {
        throw "无效的账号或密码";
    }
    else if (sys_cfg.is_active == "0") {
        throw "外部系统未开放";
    }
    else if (!sys_cfg.token) {
        throw "未配置密钥";
    }
    else {
        var sys_line_cfg = $.queryService.select("md_interface_management").eq("system_id", sys_cfg.id).eq("code", interface_code).find();
        if (!sys_line_cfg) {
            throw "接口未配置";
        }
        else if (sys_line_cfg.is_active == "0") {
            throw "接口未开放";
        }
    }
    return sys_cfg;
}

// 接入数据签名检查
common.interface_sign_check = function ($, request, url, interface_code) {
    var reqheader = request.getRequest();
    var timestamp = reqheader.getHeader("timestamp");  //取时间戳
    var nonce = reqheader.getHeader("nonce"); //取随机码
    var user = reqheader.getHeader("user");  //用户名，在外部系统中配置，每个应用变更为自己的实际值
    var password = reqheader.getHeader("password"); //密码，在外部系统中配置
    var sys_cfg = common.external_interface_check($, interface_code, user, password);
    var secret = sys_cfg.token;
    // 加密前的字符串拼接
    var sign_text = url + '&' + timestamp + '&' + nonce + '&' + user + '&' + password;
    var sign = common.getSign(sign_text, secret);// 本地加密后字符串
    var reqsign = reqheader.getHeader("sign");// 接口加密后字符串
    if (sign != reqsign) { // 匹配不上说明改账号未授权
        throw "未授权账号";
    }
    return sys_cfg;
}

// 推送外部系统检查
common.external_interface_send_check = function ($, interface_code, agent_name) {
    var sys_cfg = $.queryService.select("md_system_query").eq("name", agent_name).find(); // 查询数据
    var message;
    if (!sys_cfg) {
        message = "未配置外部系统。";
        return null;
    }
    else if (sys_cfg.is_active == "0") {
        message = "外部系统未激活。";
        return null;
    }
    else {
        message = "外部系统数据：" + common.toJson(sys_cfg);
        var sys_line_cfg = $.queryService.select("md_interface_management").eq("system_id", sys_cfg.id).eq("code", interface_code).find();
        if (!sys_line_cfg) {
            message += "未配置接口明细。";
            return null;
        }
        else if (sys_line_cfg.is_active == "0") {
            message += "接口明细未激活。";
            return null;
        }
        else {
            message += "接口明细数据：" + common.toJson(sys_cfg);
            common.getLogger("***EU日志***").info(message);
            return sys_line_cfg;
        }
    }
}


// 获取接口sign
actions.getEuInterfaceSign = function ($, namespace, request, response) {
  common.getLogger("***in_common***").info("===============getEuInterfaceSign=========start========")
  var actionData = request.body;
  var rows = actionData.selectedRows;
  var aux = actionData.aux;
  common.getLogger("***in_common***").info("=============aux===========" + aux);

  var sign_text = aux.url + '&' + aux.timestamp + '&' + aux.nonce + '&' + aux.user + '&' + aux.password;
  var sign = common.getSign(sign_text, aux.token);// 本地加密后字符串

  throw 'sign:'+sign;
  common.getLogger("***in_common***").info("===============getEuInterfaceSign==========end=========")
}
