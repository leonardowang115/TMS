function logmsg(msg) {
	common.getLogger("**********wx_login.js**********").info(msg);
}

//微信小程序Auth方法
mobileAuths.miniAppCarrierAuth = function ($, entryName) {
  logmsg("=========miniAppCarrierAuth========");
  var wx_openid = $.openId;//获取openId
  logmsg("=========wx_openid========" + wx_openid);

  var driver = $.queryService.select('md_driver_query').eq('wx_openid', wx_openid).find();
  if(!driver){
		//未绑定司机，检查是否绑定用户
		var serv = $.queryService.select('user').eq('wx_openid', wx_openid).find();
		if (!serv) {
	    throw 'unbind'
		}else {
			return {
	      'userGid':serv.user_gid,
	      'extId':serv.user_xid,
	      'userExt':{"openid":$.openId}
	    }
		}
  }else{
    return {
      'userGid':'DEFAULT.CARRIER_ADMIN',
      'extId':driver.tel,
      'userExt':{"openid":$.openId}
    }
  }
}

//司机微信小程序登录方法
mobileLogins.miniAppDriverLogin = function ($, request) {
  logmsg("=========miniAppDriverLogin========");
  var wx_openid = $.openId;//获取openId
  logmsg("=========wx_openid========" + wx_openid);

  var code = request.getBody().get("code");
  var tel = request.getBody().get("tel");
  var password = request.getBody().get("password");
  logmsg("=========code========" + code);
  logmsg("=========tel========" + tel);
  logmsg("=========password========" + password);

	/*var driver = $.queryService.select('md_driver_query').eq('tel', tel).find();
  if (!driver){
    throw "手机号或密码错误";
  }else{
		if (driver.wx_openid != null && driver.wx_openid != '' && driver.wx_openid != undefined) {
			throw "该手机号已被其他微信登陆";
		}else {
			driver.put('wx_openid', wx_openid);
			$.queryService.update('md_driver_query', driver, 'wx_openid');
			return {
				'userGid':'DEFAULT.CARRIER_ADMIN',
				'extId':tel,
				'userExt':{"openid":$.openId}
			}
		}

  }*/
    return {
      'userGid':'DEFAULT.CARRIER_ADMIN',
      'extId':tel,
      'userExt':{"openid":$.openId}
    }
}

//承运商微信小程序登录方法
mobileLogins.miniAppServLogin = function ($, request) {
  logmsg("=========miniAppServLogin========");
  var wx_openid = $.openId;//获取openId
  logmsg("=========wx_openid========" + wx_openid);

  var code = request.getBody().get("code");
  var tel = request.getBody().get("tel");
  var password = request.getBody().get("password");
  logmsg("=========code========" + code);
  logmsg("=========tel========" + tel);
  logmsg("=========password========" + password);

	// var serv = $.queryService.select('user').eq('user_xid', tel).eq('mini_password', password).find();
	var serv = $.queryService.select('user').eq('user_xid', tel).find();
	if (!serv) {
		throw "用户名或密码错误";
	}else {
		if (serv.wx_openid != null && serv.wx_openid != '' && serv.wx_openid != undefined) {
			throw "该用户已被其他微信登陆";
		}else {
			serv.put('wx_openid', wx_openid);
			$.queryService.update('user', serv, 'wx_openid');
			return {
				'userGid':serv.user_gid,
				'extId':serv.user_xid,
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
