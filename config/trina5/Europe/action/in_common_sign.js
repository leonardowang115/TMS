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

common.getSignMD5 = function (sign_text) {
    return DigestUtils.md5Hex(sign_text);
}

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
            message += "接口明细数据："+common.toJson(sys_cfg);
            common.getLogger("***EU日志***").info(message);
            return sys_line_cfg;
        }
    }
}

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