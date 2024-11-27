/**
* OCR--TOKEN获取
* 描述: TMS->OCR; 获取OCR接口的Token。
* @param $ 
* @auth hss 20241127
*/
common.get_ocr_token = function ($) {
    var ocrAppKey = $.getStringPreference('ocrAppKey', '');
    var ocrAppSecret = $.getStringPreference('ocrAppSecret', '');
    var ocrServiceType = $.getStringPreference('ocrServiceType', '');
    var token;
    // 查询是否已经有token
    var row = $.queryService.select("adapter_token").eq("title", "OCR获取Token").find();//查询token数据
    var tokenMap = common.hashMap();
    var rowMap = common.hashMap()
        rowMap.put("appKey",ocrAppKey);
        rowMap.put("appSecret",ocrAppSecret);
        rowMap.put("serviceType",ocrServiceType);
    //如果等于空，则直接调用接口，进行新增。
    if (row ==null){
        var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_ocr_token", rowMap);
        result= JSON.parse(result);
        token= result.data.accessToken;
        tokenMap.title = "OCR获取Token";
        tokenMap.token = token;
        $.queryService.insert("adapter_token", tokenMap); // 插入数据
    }else{
        //如果不等于空,则判断时间是否超两小时,超两小时需要重新获取token
        var time=row.update_date==null?row.insert_date:row.update_date;//最新时间
        var newTime = new Date(time).getTime();
        var timestamp = new Date().getTime();//当前时间戳
        var diffTime = timestamp - newTime
        logger.info("result====="+timestamp+"==2=="+newTime);
        logger.info("diffTime====="+diffTime);
        if(diffTime>7200*1000){//超过两小时调用接口
            var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_ocr_token", rowMap);
            result= JSON.parse(result);
            token= result.data.accessToken;
            $.queryService.createUpdate("adapter_token").set("token",token).eq("id", row.id).update(); 
        }else{
            token= row.token;
        }
    }
    return token;
}


/**
* OCR--调用OCR服务
* 描述: TMS->OCR; 签收单上传图片时候, 把回单单图片传输给OCR。
* @param $ 
* @auth hss 20241127
*/
common.sign_image_to_ocr = function ($, order) {
    // 查询是否已经有token
    var row = $.queryService.select("adapter_token").eq("title", "OCR获取Token").find();//查询token数据
    var ocrMap = common.hashMap();
    ocrMap.put("appKey",row.appKey);//应用key,必填
    ocrMap.put("type","OutboundOrder");//成品出库单OutboundOrder
    ocrMap.put("Content",row.token);//图片二进制流
    ocrMap.put("channelCode","custom");//渠道,固定custom
    var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_ocr_token", ocrMap);

    return token;
}


/**
 * 测试入园接口
 */
actions.admission_plan_test122 = function($, namespace, request, response){
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logger.info("rows======="+rows.size());
    //===循环处理提交记录====
     common.get_ocr_token ($);
}  