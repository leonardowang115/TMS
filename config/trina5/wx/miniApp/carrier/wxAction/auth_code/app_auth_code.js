//为手机号发送登录或注册验证码短信
httpHandlers.sendMessage= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========sendMessage");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
          $.doInNewTransaction(function (status) {
            //获取上游IPAAS传输过来的作业状态信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
          // logger.info("==============jsonText================" + jsonText)
           var row = JSON.parse(jsonText);   
            if(common.isNullOrEmptyNew(row.phone)){
               throw '请输入手机号'
            }
          //===调用公共方法生成验证码====
         var authCode = common.mobileVerificationCode();
           logger.info("生成的验证码是:"+ authCode);
          //======调用短信验证接口=======
        var  result= common.send_auth_code_interface($, row.phone, authCode);
          //定义返回数据参数
            respData.put("data",result);
          //返回报文
          httpResponse.addHeader('Content-Type', 'application/json');
          httpResponse.writer.println(common.toJson(respData));

        }) 
    }
}
httpHandlers.sendMessage.user = "DEFAULT.ADMIN"
httpHandlers.sendMessage.transaction = true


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
    var token;
    // 查询是否已经有token
    var row = $.queryService.select("adapter_token").eq("title", "APP验证码Token").find();//查询token数据
     //如果不等于空,则判断时间是否超过期时间戳（两小时）,超过过期时间需要重新获取token
     //过期时间 row.expire_time
    var timestamp = new Date().getTime();//当前时间戳
    var tokenMap = common.hashMap();
    //如果等于空，则直接调用接口，进行新增。
    if (row ==null || (row!=null && timestamp>row.expire_time)){   
         //获取短信平台相关配置
        var appKey = $.queryService.select("preference").eq("key", "app.message.appKey").find().value;
        var appSecret = $.queryService.select("preference").eq("key", "app.message.appSecret").find().value;
        var serviceType = $.queryService.select("preference").eq("key", "app.message.serviceType").find().value;
         var rowMap = common.hashMap()
            rowMap.put("appKey",appKey);
            rowMap.put("appSecret",appSecret);
            rowMap.put("serviceType",serviceType);
        //调用接口
        var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_message_token", rowMap);
        logger.info("result====="+result);
        //获取返回值
        result= JSON.parse(result);
        logger.info("存储get_message_token====="+common.toJson(result));
        var interfaceLogMap = common.hashMap();
        if(result.bizcode == 10000 || result.bizcode == '10000'){//调用成功
            interfaceLogMap.put("interface_status", "10");
        }else{
            //调用失败
            interfaceLogMap.put("error_message", result.bizmsg);
            interfaceLogMap.put("interface_status", "20");
        }
        interfaceLogMap.put("interface_code", "get_message_token");
        interfaceLogMap.put("interface_name", "小程序获取验证码");
        interfaceLogMap.put("request_data", common.toJson(rowMap));
        interfaceLogMap.put("response_data",common.toJson(result));
        interfaceLogMap.put("interface_type", "HTTP");	//接口类型
        interfaceLogMap.put("external_system", "APP");	//外部系统
        interfaceLogMap.put("interface_way", "接收");	//接口方式
        $.queryService.insert("tm_interface_log", interfaceLogMap);
        token= result.data.accessToken;
        tokenMap.title = "APP验证码Token";
        tokenMap.token = token;
        if(!common.isNullOrEmptyNew(result.data.expireTime)){
             tokenMap.expire_time = result.data.expireTime.toString();
        }
        //判断是否更新
        if(row ==null){
           $.queryService.insert("adapter_token", tokenMap); // 插入数据
        }else{
          $.queryService.createUpdate("adapter_token").set(tokenMap).eq("id", row.id).update(); 
        }

    }else{
        logger.info("=======已存在token=========="+row.token)
        token= row.token;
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




/**
*  短信发送
* 描述: 1、根据toke获取,调用短信平台获取信息
* phone 手机号;authCode 生成的验证码
* @auth hss 20250528
*/
common.send_auth_code_interface = function ($, phone, authCode) {
      //短信模板code
    var templateCode = $.queryService.select("preference").eq("key", "app.message.templateCode").find().value;
    var appKey = $.queryService.select("preference").eq("key", "app.message.appKey").find().value;
    logger.info("==========="+templateCode)
     //获取验证码
     var map =common.hashMap();
         map.put("code",authCode);
        var sendCode= common.toJson(map);//需要多次转换，{\"code\":\"123456\"}
         logger.info("sendCode====="+common.toJson(sendCode))
         
    //组装报文
    var sendMap = common.hashMap();
        sendMap.put("phoneNumbers",phone);
        sendMap.put("signName","天合光能");//默认天合光能--固定的，无法变更
        sendMap.put("templateCode",templateCode);//短信模板,用于发送短信 
        sendMap.put("templateParam",sendCode);//短信模板内容 例:{\"code\":\"123456\"}
        sendMap.put("appKey",appKey);

    var result = $.getSpringBean("AdapterProtocolService").output("", "send_app_auth_code", sendMap); 
    logger.info("result============"+common.toJson(result));
        result= JSON.parse(result);
        if(result.bizmsg=="SUCCESS"){
             result.code=200;
             //插入验证码信息表
             common.auth_code_insert($, phone, authCode, result);
         }
     //调用过公共日志接口方法
    common.insertInterfaceLogCommon ($,"tm_interface_log","send_auth_code_interface","APP-小程序登录验证码接口", common.toJson(sendMap), result, "APP")
    return result; 
}


/**
*  短信验证码存表
* 描述: 1、短信验证码发送成功之后,需要存储表。以便登录的时候验证时效性。
* phone 手机号;authCode 生成的验证码, 返回的结果result
* @auth hss 20250529
*/
common.auth_code_insert = function ($, phone, authCode, result) {
    var map=common.hashMap();
      map.put("phone",phone);
      map.put("auth_code",authCode);
      map.put("request_id",result.data.data.requestId);
    $.queryService.insert("md_auth_code", map); // 插入数据
}