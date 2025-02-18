function logmsg(msg) {
	common.getLogger("**********wx_login.js**********").info(msg);
}

//微信小程序Auth方法
mobileAuths.miniAppCarrierAuth = function ($, entryName) {
  logmsg("=========miniAppCarrierAuth========");
  var wx_open_id = $.openId;//获取openId
  logmsg("=========wx_open_id========" + wx_open_id);

  var driver = $.queryService.select('md_driver').eq('wx_open_id', wx_open_id).find();
  if(!driver){
    throw 'unbind'
  }else{
    return {
      'userGid':'DEFAULT.driver_admin',
      'extId':driver.tel,
      'userExt':{"openid":$.openId}
    }
  }
}

//微信小程序登录方法
mobileLogins.miniAppCarrierLogin = function ($, request) {
  logmsg("=========miniAppCarrierLogin========");
  var wx_open_id = $.openId;//获取openId
  logmsg("=========wx_open_id========" + wx_open_id);

  var code = request.getBody().get("code");
  var tel = request.getBody().get("tel");
  var password = request.getBody().get("password");
  logmsg("=========code========" + code);
  logmsg("=========tel========" + tel);
  logmsg("=========password========" + password);

  var driver = $.queryService.select('rg_wx_driver').eq('tel', tel).eq('mini_password', password).find();
  if (!driver){
    throw "手机号或密码错误";
  }else{
		if (driver.wx_open_id != null && driver.wx_open_id != '' && driver.wx_open_id != undefined) {
			throw "该手机号已被其他微信登陆";
		}else {
			driver.put('wx_open_id', wx_open_id);
			$.queryService.update('rg_wx_driver', driver, 'wx_open_id');
			return {
				'userGid':'DEFAULT.driver_admin',
				'extId':tel,
				'userExt':{"openid":$.openId}
			}
		}

  }
}

//获取微信unionid和openid
common.getWxUnionidAndOpenid=function ($, code) {
  var appid = $.preferenceService.getString("pordminiappid1", null, null);
  var secret = $.preferenceService.getString("pordminiscope1", null, null);
  print("appid  :  " + appid);
  print("secret  :  " + secret);
  var url = "https://api.weixin.qq.com/sns/jscode2session?appid=" + appid +
      "&secret=" + secret +
      "&js_code=" + code +
      "&grant_type=authorization_code";
  print("url  :  " + url);
  var result = common.httpRequest
      .get("https://api.weixin.qq.com/sns/jscode2session?")
      .query("grant_type", "authorization_code")
      .query("appid", appid)
      .query("secret", secret)
      .query("js_code", code)
      .timeout(3000)
      .send();

  result = result.toString();
  var resultData = result.substring(result.indexOf("{"));
  print("jscode2session " + resultData);
  resultData = JSON.parse(resultData);
  print("unionid " + resultData.unionid);
  print("openid " + resultData.openid);
  return resultData;
}
