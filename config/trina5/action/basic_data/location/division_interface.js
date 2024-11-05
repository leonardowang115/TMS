/**
* 中国行政区域接口--》天合光能行政区划中国下发接口
* 描述: 1、MDM->IPAAS->TMS; 获取中国的行政区域（省市区行政代码等）；包含中国的国家信息、省份信息、市、区/县信息(到中国的区县层级）
* @param $
* @auth hss 20241104
*/
httpHandlers.china_district_division = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========china_district_division");
        var logMap = common.hashMap();
        var jsonText;//接收参数
        var respData;//返回报文
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的中国行政区域
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmpty(jsonText)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.httpHandlers.message_is_null")
            }
            var row = JSON.parse(jsonText);
            //=========获取json中的参数============
            var Mdmid = row.MDMID;//MDMID
            var Countrycode3 = row.CountryCode3;//国家3位编码
            var CountrynameSa = row.CountryName_SA;//国家阿拉伯语名称
            var CountryCode = row.CountryCode;//国家编码
            var CountryNamePl = row.CountryName_PL;//国家波兰语名称
            var CountryNameDe = row.CountryName_DE;//国家德语名称
            var CountryNameJp = row.CountryName_JP;//国家日文名称
            var CountryNameEs = row.CountryName_ES;//国家西班牙语名称
            var CountryNameIt =row.CountryName_IT;//国家意大利语名称
            var CountryNameEn =row.CountryName_EN;//国家英文名称
            var CountryNameCn =row.CountryName_CN;//国家中文名称
            var DistrictCode =row.DistrictCode;//区编码
            var DistrictNameEn =row.DistrictName_EN;//区英文名称
            var DistrictnameCn =row.DistrictName_CN;//区中文名称
            var ProvinceCode =row.ProvinceCode;//省州郡编码
            var ProvinceNameEn =row.ProvinceName_EN;//省州郡英文名称
            var ProvinceNameCn =row.ProvinceName_CN;//省州郡中文名称
            var CityCode =row.CityCode;//市编码
            var CityNameEn =row.CityName_EN;//市英文名称
            var CityNameCn =row.CityName_CN;//市中文名称
            var CountryOperationType =row.CountryOperationType;//行政区划操作类型
            var EnglishSplicing =row.EnglishSplicing;//英文拼接
            var ChineseSplicing =row.ChineseSplicing;//中文拼接
            //写入地址信息表
            map.put("type","division");//默认行政区域
            map.put("full_name",ChineseSplicing);//中文全称
            map.put("english_full_name",EnglishSplicing);//英文全称
            map.put("code",DistrictCode);//区编码
            map.put("name",DistrictnameCn);//区中文名称
            map.put("english_name",DistrictNameEn);//区英文全称
            map.put("district_code",DistrictCode);//区县代码
            map.put("district",DistrictnameCn);//区县
            map.put("city_code",CityCode);//市编码
            map.put("city",CityNameCn);//市中文名称
            map.put("province_code",ProvinceCode);//省州郡编码
            map.put("province",ProvinceNameCn);//省州郡中文名称
            map.put("country_code",CountryCode);//国家中文名称
            map.put("country",CountryNameCn);//国家中文名称
            map.put("iso1",CountryCode);//国家二字代码
            //==判断数据是否新增、修改等
           if(CountryOperationType == "新增"){
               map.put("refer_id",Mdmid);//外部系统ID
               map.put("is_active","是");//是否生效
               var districtDate = $.queryService.select("md_division_query").eq("code", DistrictCode).find();
               if(districtDate==null){
                  $.queryService.insert("md_division_query", map); 
               }
               //根据发送的省市区，判断当前城市行政区域存在不
               var cityDate = $.queryService.select("md_division_query").eq("code", CityCode).find();
               logger.info("城市数据========"+cityDate)
               if(cityDate==null){
                  var cityMap =common.hashMap();
                    cityMap.put("type","division");//默认行政区域
                    cityMap.put("is_active","是");//是否生效
                    cityMap.put("full_name",CountryNameCn+ProvinceNameCn+CityNameCn);//中文全称
                    cityMap.put("english_full_name",CountryNameEn+ProvinceNameEn+CityNameEn);//英文全称
                    cityMap.put("code",CityCode);//市编码
                    cityMap.put("name",CityNameCn);//市中文名称
                    cityMap.put("english_name",CityNameEn);//市英文全称
                    cityMap.put("city_code",CityCode);//市编码
                    cityMap.put("city",CityNameCn);//市中文名称
                    cityMap.put("province_code",ProvinceCode);//省州郡编码
                    cityMap.put("province",ProvinceNameCn);//省州郡中文名称
                    cityMap.put("country_code",CountryCode);//国家中文名称
                    cityMap.put("country",CountryNameCn);//国家中文名称
                    cityMap.put("iso1",CountryCode);//国家二字代码
                   $.queryService.insert("md_division_query", cityMap); 
               }
    
            }else{
                var divisionDate = $.queryService.select("md_division_query").eq("refer_id", Mdmid).find();
                //是否修改和失效
                if(divisionDate != null){
                    if(CountryOperationType == "修改"){
                        $.queryService.createUpdate("md_division_query").set(map).eq("refer_id", Mdmid).update(); 
                    }
                    if(CountryOperationType == "失效"){
                        $.queryService.createUpdate("md_division_query").set("is_active","否").eq("refer_id", Mdmid).update(); 
                    }
               }

            }
            //定义返回数据参数
            respData = common.division_return("200", "接收成功", "success");
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
            logMap.put("interface_status", "10");	//接口状态

        } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            respData = common.division_return("400", e, "fail");
            httpResponse.writer.println(common.toJson(respData));
            //日志表
            logMap.put("interface_status", "20");	//接口状态-异常
            logMap.put("error_message", e);	//异常信息
        }
            logMap.put("interface_code", "china_district_division");	//接口代码
            logMap.put("interface_name", "行政区划中国省市区下发接口");	//接口描述
            logMap.put("interface_type", "HTTP");	//接口类型
            logMap.put("external_system", "interface");	//外部系统
            logMap.put("interface_way", "MDM->IPAAS/外部输入");	//接口方式
            logMap.put("request_data", jsonText);	//请求报文
            logMap.put("response_data", common.toJson(respData));	//响应报文
        $.queryService.insert("tm_mdm_interface_log",logMap);
    }
}
httpHandlers.china_district_division.user = "DEFAULT.ADMIN"




/**
* 行政区划省州郡--》天合光能行政区划省州郡下发接口
* 描述: 1、MDM->IPAAS->TMS; 获取省州郡行政区域；接口包含了所有国家的信息，以及所有国家的省州郡信息（到省州郡层级，包含所有的国家及省州郡）
* @param $
* @auth hss 20241104
*/
httpHandlers.province_division = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========province_division");
        var logMap = common.hashMap();
        var respData;//返回报文
        var jsonText;//接收报文
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的中国行政区域
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmpty(jsonText)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.httpHandlers.message_is_null")
            }
            var row = JSON.parse(jsonText);
            //=========获取json中的参数============
            var Mdmid = row.MDMID;//MDMID
            var Countrycode3 = row.CountryCode3;//国家3位编码
            var CountryNameSa = row.CountryName_SA;//国家阿拉伯语名称
            var CountryCode = row.CountryCode;//国家编码
            var CountryNamePl = row.CountryName_PL;//国家波兰语名称
            var CountryNameDe = row.CountryName_DE;//国家德语名称
            var CountryNameJp = row.CountryName_JP;//国家日文名称
            var CountryNameEs = row.CountryName_ES;//国家西班牙语名称
            var CountryNameIt =row.CountryName_IT;//国家意大利语名称
            var CountryNameEn =row.CountryName_EN;//国家英文名称
            var CountryNameCn =row.CountryName_CN;//国家中文名称
            var ProvinceCode =row.ProvinceCode;//省州郡编码
            var ProvinceNameEn =row.ProvinceName_EN;//省州郡英文名称
            var ProvinceNameCn =row.ProvinceName_CN;//省州郡中文名称
            var CountryOperationType =row.CountryOperationType;//行政区划操作类型
            var EnglishSplicing =row.EnglishSplicing;//英文拼接
            var ChineseSplicing =row.ChineseSplicing;//中文拼接
            //写入地址信息表
            map.put("type","division");//默认行政区域
            map.put("full_name",ChineseSplicing);//中文全称
            map.put("english_full_name",EnglishSplicing);//英文全称
            map.put("code",ProvinceCode);//省州郡编码
            map.put("name",ProvinceNameCn);//省州郡中文名称
            map.put("english_name",ProvinceNameEn);//区英文全称
            map.put("province_code",ProvinceCode);//省州郡编码
            map.put("province",ProvinceNameCn);//省州郡中文名称
            map.put("country_code",CountryCode);//国家中文名称
            map.put("country",CountryNameCn);//国家中文名称
            map.put("iso1",CountryCode);//国家二字代码
            //==判断数据是否新增、修改等
           if(CountryOperationType == "新增"){
               map.put("refer_id",Mdmid);//外部系统ID
               map.put("is_active","是");//是否生效
               var districtDate = $.queryService.select("md_division_query").eq("code", ProvinceCode).find();
               if(districtDate==null){
                  $.queryService.insert("md_division_query", map); 
               }
            }else{
                var divisionDate = $.queryService.select("md_division_query").eq("refer_id", Mdmid).find();
                //是否修改和失效
                if(divisionDate != null){
                    if(CountryOperationType == "修改"){
                        $.queryService.createUpdate("md_division_query").set(map).eq("refer_id", Mdmid).update(); 
                    }
                    if(CountryOperationType == "失效"){
                        $.queryService.createUpdate("md_division_query").set("is_active",false).eq("refer_id", Mdmid).update(); 
                    }
               }

            }
            //定义返回数据参数
            respData = common.division_return("200", "接收成功", "success");
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
            logMap.put("interface_status", "10");	//接口状态-异常

        } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
             respData = common.division_return("400", e, "fail");
            httpResponse.writer.println(common.toJson(respData));
            //日志表
            logMap.put("interface_status", "20");	//接口状态-异常
            logMap.put("error_message", e);	//异常信息
        }
            logMap.put("interface_code", "province_division");	//接口代码
            logMap.put("interface_name", "行政区划省州郡下发接口");	//接口描述
            logMap.put("interface_type", "HTTP");	//接口类型
            logMap.put("external_system", "interface");	//外部系统
            logMap.put("interface_way", "MDM->IPAAS/外部输入");	//接口方式
            logMap.put("request_data", jsonText);	//请求报文
            logMap.put("response_data", common.toJson(respData));	//响应报文
        $.queryService.insert("tm_mdm_interface_log",logMap);
    }
}
httpHandlers.province_division.user = "DEFAULT.ADMIN"



/**
* 行政区划国家--》天合光能行政区划国家下发接口
* 描述: 1、MDM->IPAAS->TMS; 获取行政区划所有国家；接口中不包含省州郡、区县等字段信息；（到国家层级，包含所有国家）
* @param $
* @auth hss 20241104
*/
httpHandlers.country_division = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========china_district_division");
        var logMap = common.hashMap();
        var jsonText;//接收参数
        var respData;//返回报文
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的中国行政区域
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmpty(jsonText)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.httpHandlers.message_is_null")
            }
            var row = JSON.parse(jsonText);
            //=========获取json中的参数============
            var Mdmid = row.MDMID;//MDMID
            var Countrycode3 = row.CountryCode3;//国家3位编码
            var CountrynameSa = row.CountryName_SA;//国家阿拉伯语名称
            var CountryCode = row.CountryCode;//国家编码
            var CountryNamePl = row.CountryName_PL;//国家波兰语名称
            var CountryNameDe = row.CountryName_DE;//国家德语名称
            var CountryNameJp = row.CountryName_JP;//国家日文名称
            var CountryNameEs = row.CountryName_ES;//国家西班牙语名称
            var CountryNameIt =row.CountryName_IT;//国家意大利语名称
            var CountryNameEn =row.CountryName_EN;//国家英文名称
            var CountryNameCn =row.CountryName_CN;//国家中文名称
            var CountryOperationType =row.CountryOperationType;//行政区划操作类型
            var EnglishSplicing =row.EnglishSplicing;//英文拼接
            var ChineseSplicing =row.ChineseSplicing;//中文拼接
            //写入地址信息表
            map.put("type","division");//默认行政区域
            map.put("full_name",ChineseSplicing);//中文全称
            map.put("english_full_name",EnglishSplicing);//英文全称
            map.put("code",CountryCode);//国家编码
            map.put("name",CountryNameCn);//国家中文名称
            map.put("english_name",CountryNameEn);//国家英文全称
            map.put("country_code",CountryCode);//国家中文名称
            map.put("country",CountryNameCn);//国家中文名称
            map.put("country_sa",CountrynameSa);//国家阿拉伯语名称
            map.put("country_pl",CountryNamePl);//国家波兰语
            map.put("country_de",CountryNameDe);//国家德语名称
            map.put("country_jp",CountryNameJp);//国家日文名称
            map.put("country_es",CountryNameEs);//国家西班牙语名称
            map.put("country_it",CountryNameIt);//国家意大利语名称
            map.put("iso1",CountryCode);//国家二字代码
            map.put("iso2",Countrycode3);//国家三字代码
            //==判断数据是否新增、修改等
           if(CountryOperationType == "新增"){
               map.put("refer_id",Mdmid);//外部系统ID
               map.put("is_active","是");//是否生效
               var districtDate = $.queryService.select("md_division_query").eq("code", CountryCode).find();
               if(districtDate==null){
                  $.queryService.insert("md_division_query", map); 
               }    

            }else{
                var divisionDate = $.queryService.select("md_division_query").eq("refer_id", Mdmid).find();
                //是否修改和失效
                if(divisionDate != null){
                    if(CountryOperationType == "修改"){
                        $.queryService.createUpdate("md_division_query").set(map).eq("refer_id", Mdmid).update(); 
                    }
                    if(CountryOperationType == "失效"){
                        $.queryService.createUpdate("md_division_query").set("is_active",false).eq("refer_id", Mdmid).update(); 
                    }
               }

            }
            //定义返回数据参数
             respData = common.division_return("200", "接收成功", "success");
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
            logMap.put("interface_status", "10");	//接口状态

        } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            respData = common.division_return("400", e, "fail");
            httpResponse.writer.println(common.toJson(respData));
            //日志表
            logMap.put("interface_status", "20");	//接口状态-异常
            logMap.put("error_message", e);	//异常信息
        }

        logMap.put("interface_code", "country_division");	//接口代码
        logMap.put("interface_name", "行政区划国家下发接口");	//接口描述
        logMap.put("interface_type", "HTTP");	//接口类型
        logMap.put("external_system", "interface");	//外部系统
        logMap.put("interface_way", "MDM->IPAAS/外部输入");	//接口方式
        logMap.put("request_data", jsonText);	//请求报文
        logMap.put("response_data", common.toJson(respData));	//响应报文
      $.queryService.insert("tm_mdm_interface_log",logMap);

    }
}
httpHandlers.country_division.user = "DEFAULT.ADMIN"

/**
* 公共返回参数设置
* @param $  code状态编码; msg调用结果描述;messageType 成功失败；
* @auth hss 20241105
*/
common.division_return = function(code, msg, messageType) {
        var respData = common.hashMap(
            "code", code,
            "message", msg,
            "messageType",messageType,
            "exception",null,
            "traceId",null,
            "stackTrace",null,
            "data",null,
            "renewedToken",null,
            "duration",false,
            "messageDurative",false
        )
     return respData;
}   
