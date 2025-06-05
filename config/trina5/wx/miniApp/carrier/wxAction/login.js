function logmsg(msg) {
	common.getLogger("**********wx_login.js**********").info(msg);
}
var BCryptPasswordEncoder = Java.type("org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder");
var encoder = new BCryptPasswordEncoder();
//微信小程序Auth方法
mobileLogins.miniAppCarrierAuth = function ($, request) {
  var row = request.getBody();//获取参数信息
  var wxOpenid =  common.getWxUnionidAndOpenid($, row.code); //获取openId
   logger.info("wx_openid====="+ wxOpenid.openid)

  var driverList = $.queryService.select('md_driver_query').eq('wx_openid',  wxOpenid.openid).findAll();
  if(driverList.size()==0){
		//未绑定司机，检查是否绑定用户
		var serv = $.queryService.select('user').eq('wx_openid',  wxOpenid.openid).find();
		if (!serv) {
	    throw '请重新登录!'
		}else {
			return {
	      'userGid':serv.user_gid,
	      'extId':serv.mobile,
	      'userExt':{"openid": $.openId}
	    }
		}
  }else{
    return {
      'userGid':'DEFAULT.CARRIER_ADMIN',
      'extId':driverList[0].tel,
      'userExt':{"openid": $.openId}
    }
  }
}

//司机微信小程序登录方法()验证码+手机号登录）
mobileLogins.miniAppDriverLogin = function ($, request) {
  logmsg("=========miniAppDriverLogin========");
  var row = request.getBody();//获取参数信息
  logmsg("=========row========" + row);
  var params = row.params
  //获取手机号和密码
  var tel = params.phone;//手机号
  var authCode = params.authCode;//验证码
	var driverList = $.queryService.select('md_driver_query').eq('tel', tel).findAll();
  if (driverList.size()==0){
    throw "手机号在系统中不存在,请联系管理员";
  }else{
     //查询验证码信息表,检验验证码的的有效性。暂时设置5分钟.如果多条,排序取第一条；.and(" md_auth_code.insert_date >= SYSDATE - 5 / (24 * 60) ")
     	var codeList = $.queryService.select('md_auth_code').eq('phone', tel).and(" TRUNC(md_auth_code.insert_date) = TRUNC(SYSDATE) ")
                                                                                       .orderBy("insert_date", "DESC").findAll();
      if(codeList.size()==0){
          throw "请先获取验证码";
      }else{
         if(authCode == codeList[0].auth_code){
             //先验证是否超过时效
           var timestamp = new Date().getTime();//当前时间戳
           var newTime = new Date(codeList[0].insert_date).getTime();//获取验证码时间
           var diffTime = timestamp - newTime;
        logger.info("当前时间：====="+timestamp+"==验证码获取时间=="+newTime+"====时间差===="+diffTime);
          if(diffTime>5*60*1000){//验证码时效是5分钟
              throw "验证码超过有效期,请重新获取";   
           }
         }else{
            throw "验证码错误";
         }
      }
     
		if (common.isNullOrEmptyNew(driverList.get(0).wx_openid)) {
       //如果openid等于空,则调用接口获取openid。
      var wxOpenid =  common.getWxUnionidAndOpenid($, row.code);
      driverList.forEach(function(aux){
        aux.put('wx_openid', wxOpenid.openid);
      })
      $.queryService.batchUpdate('md_player', driverList, 'wx_openid'); 
      return {
				 'userGid':'DEFAULT.CARRIER_ADMIN',
				 'extId':tel,
				 'userExt':{"openid":wxOpenid.openid,"mobile":tel}
			}
		}else {
			return {
				 'userGid':'DEFAULT.CARRIER_ADMIN',
				 'extId':tel,
				 'userExt':{"openid":driverList.get(0).wx_openid,"mobile":tel}
			}
		}
  }

}

//承运商微信小程序登录方法（账号密码登录）
mobileLogins.miniAppServLogin = function ($, request) {
  logmsg("=========miniAppServLogin========");
  var row = request.getBody();//获取参f数信息
  var params = row.params
  //获取账号和密码
  var userName = params.userName;//账号
  var password = params.password;//密码

	var serv = $.queryService.select('user').eq('user_xid', userName).find(); 
	if (!serv) {
		throw "用户名或密码错误";
	}else {
    //如果存在用户，则验证密码
    var result =encoder.matches(password, serv.password)
    if(!result){
       throw "用户名或密码错误";
    }
		if (common.isNullOrEmptyNew(serv.wx_openid)) {
         //如果openid等于空,则调用接口获取openid。
         var wxOpenid =  common.getWxUnionidAndOpenid($, row.code); 
         $.queryService.createUpdate("user").set("wx_openid",wxOpenid.openid).eq("user_gid", serv.user_gid).update(); 

         return {
           'userGid': serv.user_gid,
           'extId': serv.mobile,
           'userExt':{"openid":wxOpenid.openid}
         }
		}else {
			return {
				'userGid':serv.user_gid,
				'extId':serv.mobile,
				'userExt':{"openid":serv.wx_openid}
			}
		}
	}
}

 //用户信息退出登录, 并清除openid
 mobileActions.logout = function ($, request,  response) {
     var userName = $.userName;//当前登录用户
      var row = request.getBody();//获取参f数信息
      var args = row.args;
    logger.info("userName========="+userName);
     logger.info("row========="+common.toJson(row));
    //如果是司机
    if(userName=="DEFAULT.CARRIER_ADMIN"){
      	var driverList = $.queryService.select('md_driver_query').eq('tel', args.phone).findAll();
        //清除司机的openid
         driverList.forEach(function(aux){
             //更新
            $.queryService.createUpdate("md_driver_query").set("wx_openid",null).eq("id",aux.id).update();
        })

    }else{
       //查询用户信息
      	var userList = $.queryService.select('user').eq('user_gid', userName).findAll(); 
       //清除用户的openid
         userList.forEach(function(aux){
             //更新用户信息
            $.queryService.createUpdate("user").set("wx_openid",null).eq("user_gid",aux.user_gid).update();
        })

    }
 //返回参数
  var map = common.hashMap();
    map.put("messageType","success");
    response.data = map;
    response.message = 'success';
 }



 //获取用户信息、角色信息
 mobileActions.getUserInfo = function ($, request,  response) {
        var userName = $.userName;//当前登录用户
    logger.info("userName========="+userName);
    //获取用户信息
   var userList = $.queryService.select('user').eq('user_gid', userName).find();;
   //获取角色信息  
   var roleList = $.queryService.select('role').eq('role_gid', userList.default_role_gid).find();;
     //返回参数
       userList.role=roleList;
       userList.mobile=$.extId;
    response.data = userList;
    response.message = 'success'
 }


 //获取微信unionid和openid
common.getWxUnionidAndOpenid=function ($, code) {
    var appid = $.queryService.select("preference").eq("key", "app.appId").find().value;
    var secret = $.queryService.select("preference").eq("key", "app.appSecret").find().value;
  logmsg("appid  :  " + appid);
  logmsg("secret  :  " + secret);
  var url = "https://api.weixin.qq.com/sns/jscode2session?appid=" + appid +
      "&secret=" + secret +
      "&js_code=" + code +
      "&grant_type=authorization_code";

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
  resultData = JSON.parse(resultData);
  return resultData;
}



//密码加密
common.appPWDEncrypt = function (password) {
  try {
      var password = encoder.encode(password)
      return password;
  } catch (e) {
      return "加密失败";
  }
}

//验证密码是否一致
common.appMatches = function (password,password_old) {
  try {
    var password =encoder.matches(password, password_old)
      return password;
  } catch (e) {
      return "对比失败";
  }
}