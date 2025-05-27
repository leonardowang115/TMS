var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
var Base64 = Java.type("java.util.Base64");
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
        logger.info("result====="+common.toJson(result));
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
        logger.info("result====="+timestamp+"==2=="+newTime+"diffTime====="+diffTime);
        if(diffTime>7200*1000){//超过两小时调用接口
            var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "get_ocr_token", rowMap);
            result= JSON.parse(result);
            token= result.data.accessToken;
            $.queryService.createUpdate("adapter_token").set("token",token).eq("id", row.id).update(); 
        }else{
            token= row.token;
        }
    }
    logger.info("token=="+token)
    return token;
}


/**
* OCR--调用OCR服务
* 描述: TMS->OCR; 签收单上传图片时候, 把回单单图片传输给OCR。
* @param $  image (string类型的图片字段);head代表头回单数据
* @auth hss 20241127
*/
common.sign_image_to_ocr = function ($, row, head) {
    var appKey = $.getStringPreference('ocrAppKey', '');
    logger.info("=========appKey========:"+appKey)

    var mesList = new java.util.HashSet();//去重参数
    var returnMap = common.hashMap();
    var totle=0;
    // 查询是否已经有token
    var pairs 
    if(!common.isNullOrEmpty(row.image_address)){
        pairs = row.image_address.split('|'); // 按照'|'拆分
    }else{
        pairs = row.image_group.split('|'); 
    }
    pairs.forEach(function(img) {
         //获取回单信息
        var ocrMap = common.hashMap();
        var parts = img.split('='); // 按照'='拆分
        //查询图片信息,将BLOB转换为字节数组
         logger.info("code===:"+parts[1]);
         var doc = $.documentService.get(parts[1]);
         if (doc == null) {
            throw "数据中不含图片信息，请检查数据"
         }
           //字节读
           var bytes = doc.getBytes();
           //字节读
           var inStream = new ByteArrayInputStream(bytes);
           var ByteArrayType = Java.type("byte[]");
           var byte = new ByteArrayType(1024);
           var ByteArrayOutputStream = Java.type("java.io.ByteArrayOutputStream");
           var out = new ByteArrayOutputStream(1024);
           var size = 0;
           //读文本到最后一行为-1时，退出
            while ((size = inStream.read(byte)) != -1) {
                out.write(byte, 0, size);
            }    
         //================调用接口============
     var base64Image = Base64.getEncoder().encodeToString(out.toByteArray())
          ocrMap.put("appKey",appKey);//应用key,必填
          ocrMap.put("type","OutboundOrder");//成品出库单OutboundOrder
          ocrMap.put("channelCode","custom");//渠道,固定custom
          ocrMap.put("base64Image",base64Image);
    //调用接口
    var result = $.applicationContext.getBean("AdapterProtocolService").output(null, "sign_image_to_ocr", ocrMap);
    //返回参数
    logger.info("result==:"+result);
         result= JSON.parse(result);
         if(result.bizmsg=="SUCCESS"){
            result.code=200; 
          logger.info("====返回图片单号====："+result.data.apiData.podNo);
             //判断单号是否存在，有可能返回成功，单号不存在
             if(common.isNullOrEmptyNew(result.data.apiData.podNo)){
                mesList.add("识别失败，返回单号为空；");
                totle+=1;
             }else{
                if(head.pod_no != result.data.apiData.podNo){
                   mesList.add("识别成功，但单号："+result.data.apiData.podNo+"与原单据不匹配；");
                   totle+=1;
                }else{
                   mesList.add("识别成功，单号："+result.data.apiData.podNo+"；");
                }
             }
         }else{
            mesList.add("识别信息失败【"+result.bizmsg+"】；");
            totle+=1;
         }
        //调用过公共日志接口方法
      common.insertInterfaceLogCommon ($,"tm_interface_log","sign_image_to_ocr","签收图片下放OCR", common.toJson(ocrMap), result, "OCR")   
       //返回参数：{"bizcode":10000,"bizmsg":"SUCCESS","data":{"trackId":"c1c7056f-eea0-4173-ac55-7bc9756ad4ee","requestDate":"2024-12-05T01:20:39.052+00:00","responseDate":"2024-12-05T01:20:40.338+00:00","apiData":{"ocrType":"成品出库单","ocrTypeCode":"OutboundOrder"}}}
    });
      returnMap.put("mesList",mesList);//成功
      returnMap.put("totle",totle);//如果等于零，则代表全部识别成功。
    return returnMap;
}

/**
* OCR接口befor方法: 获取动态的json的数据
* @param $ 
* @auth hss 20241128
*/
common.image_to_ocr_before = function ($, request, data) {
    var row = $.queryService.select("adapter_token").eq("title", "OCR获取Token").find();//查询token数据   
     request.form("appKey",data.appKey)
            .form("type",data.type)
            .form("channelCode",data.channelCode)
            .form("verify",false)
            .form("async",false)
            .form("base64Image",data.base64Image)
            .header("token", row.token)
            .contentType("multipart/form-data", "UTF-8");    
}


/**
* 定时任务: 定时执行
* @param $ 
* @auth hss 20241128
*/
tasks.ocr_get_token_task = function ($, taskContext, args) {
    logger.info("=========定时获取ocr token=============");
      //调用公共方法
      common.get_ocr_token ($);
}  
tasks.ocr_get_token_task.transaction = true;//加入事务控制



/**
 * 执行异步任务, 实现ocr图片识别。
 * @param {*} $
 * @auth hss 20250527
 */
tasks.ocrIdentifyTask = function($, taskContext, args) {
	logger.info("====开始执行OCR异步任务=====")
    //args代表回单信息
    for (var i = 0; i < args.length; i++) {
        logger.info("args[i].pod_no=============="+args[i])
        var top=0;
         var list = new java.util.HashSet();//去重参数
         //查询回单下所有明细
        var ieList=$.queryService.select("tm_ie_shipmentstatus").eq('pod_no',args[i].id).findAll();
        if(ieList.size()==0){//删除的时候需要判断
          $.queryService.createUpdate("tm_lw_pod").set("push_ocr_flag",null).set("ocr_remark",null).eq("id", args[i].id).update();     
        }else{
           ieList.forEach(function(row) {
            //每条明细签收的数据，可能会存在一个签收明细，多张图片
            //执行公共方法调用ocr接口(每次调用接口时,需要将回单上所有图片全量调用OCR接口);                                                                                                                                                                                                                                                                                                                                        
            var returnData = common.sign_image_to_ocr ($, row, args[i]);
             logger.info("returnData.totle===="+returnData.totle)
            top += returnData.totle;
            //更新备注
            $.queryService.createUpdate("tm_ie_shipmentstatus").set("ocr_remark",returnData.mesList).eq("id", row.id).update();     
                list.addAll(returnData.mesList);//汇总返回信息
            });
            //更新回单标识  
            if(top==0){
                $.queryService.createUpdate("tm_lw_pod").set("push_ocr_flag","1").set("ocr_remark",list).eq("id", args[i].id).update();     
            }else{
                $.queryService.createUpdate("tm_lw_pod").set("push_ocr_flag","0").set("ocr_remark",list).eq("id", args[i].id).update();  
            }
        } 
   }
	
}


/**
* 测试接口action
* @param $ 
* @auth hss 20241128
*/
actions.ocr_interface_test = function ($, namespace, request, response) {
    var actionData = request.body;
    var rows = actionData.selectedRows;
      //循环获取数据
      rows.forEach(function(row){
          common.sign_image_to_ocr($, row);
      });
}