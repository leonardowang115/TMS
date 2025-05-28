//为手机号发送登录或注册验证码短信
mobileActions.sendMessage = function ($, request,  response) {
    logger.info("=========sendMessage========");
    var row = request.getBody();//获取参数信息

    logger.info("row=============="+common.toJson(row))
  // 使用示例
var code = common.mobileVerificationCode();
 logger.info("生成的验证码是:"+ code);
  var aps=common.hashMap();
  aps.put("code","cccc");
  aps.put("name","222");
   //返回参数
   var map = common.hashMap();
       map.put("datas", aps);
    response.data = map;
    response.message = 'success'
  }


//获取随机6位数验证码
common.mobileVerificationCode=function () {
    return Math.floor(100000 + Math.random() * 900000).toString();
}



/**
* 短信服务--TOKEN获取
* 描述: TMS->短信平台; 获取短信平台接口的Token。
* @param $ 
* @auth hss 20250528
*/
common.get_sms_token = function ($) {
    //获取短信平台相关配置
    var appKey = $.queryService.select("preference").eq("key", "app.message.appKey").find().value;
    var appSecret = $.queryService.select("preference").eq("key", "app.message.appSecret").find().value;
    var serviceType = $.queryService.select("preference").eq("key", "app.message.serviceType").find().value;
    var token;
    // 查询是否已经有token
    var row = $.queryService.select("adapter_token").eq("title", "APP验证码Token").find();//查询token数据
    var tokenMap = common.hashMap();
    var rowMap = common.hashMap()
        rowMap.put("appKey",appKey);
        rowMap.put("appSecret",appSecret);
        rowMap.put("serviceType",serviceType);
    //如果等于空，则直接调用接口，进行新增。
    if (row ==null){
        var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_message_token", rowMap);
        logger.info("result====="+result);
        result= JSON.parse(result);
        token= result.data.accessToken;
        tokenMap.title = "APP验证码Token";
        tokenMap.token = token;
        if(!common.isNullOrEmptyNew(result.data.expireTime)){
             tokenMap.expire_time = result.data.expireTime.toString();
        }
        $.queryService.insert("adapter_token", tokenMap); // 插入数据
    }else{
        //如果不等于空,则判断时间是否超过期时间戳（两小时）,超过过期时间需要重新获取token
        var expireTime=row.expire_time;//过期时间
        var timestamp = new Date().getTime();//当前时间戳
        logger.info("result====="+timestamp+"==22222222=="+expireTime);
        if(timestamp>expireTime){//超过两小时调用接口
            var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_message_token", rowMap);
            result= JSON.parse(result);
            token= result.data.accessToken;
            $.queryService.createUpdate("adapter_token").set("token",token).eq("id", row.id).update(); 
        }else{
            token= row.token;
        }
    }
    logger.info("======token======"+token)
    return token;
}


/**
* 定时任务: 定时执行
* @param $ 
* @auth hss 20241128
*/
tasks.get_sms_token_task = function ($, taskContext, args) {
    logger.info("=========定时获取验证码token=============");
      //调用公共方法
      common.get_sms_token ($);
}  
tasks.get_sms_token_task.transaction = true;//加入事务控制
