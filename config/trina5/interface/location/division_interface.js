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
        $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的中国行政区域
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            if(jsonText === '{}'){
                throw "报文信息为空";
             }
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw "报文信息为空";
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
            map.put("data_source","MDM");//数据来源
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
            map.put("refer_id",Mdmid);//外部系统ID
            map.put("division_type","district");//行政区类型
            //==判断数据是否新增、修改等
            var districtDate = $.queryService.select("md_division_query").eq("code", DistrictCode).eq("division_type","district").eq("type","division").find();
           if(districtDate == null){
             map.put("is_active",1);//是否生效
               if(CountryOperationType == "新增"){
                  $.queryService.insert("md_division_query", map); 
               }else{
                  throw "数据不存在，状态错误。请发送新增状态"
               }
            
            }else{
                //是否修改和失效
                if(CountryOperationType == "修改"){
                    $.queryService.createUpdate("md_division_query").set(map).eq("code", DistrictCode).eq("division_type","district").eq("type","division").update(); 
                }else if(CountryOperationType == "失效"){
                    $.queryService.createUpdate("md_division_query").set("is_active",0).eq("code", DistrictCode).eq("division_type","district").eq("type","division").update(); 
                }else{
                    throw "数据已经存在，状态错误。请发送修改或者失效状态" 
                }
            }
            //=======根据发送的省市区，判断当前城市行政区域存在不，根据行政区编码判断，这个是唯一的========
            var cityDate = $.queryService.select("md_division_query").eq("code", CityCode).eq("division_type","city").eq("type","division").find();
            logger.info("城市数据========"+cityDate)
            var cityMap =common.hashMap();
                cityMap.put("data_source","MDM");//数据来源
                cityMap.put("type","division");//默认行政区域
                cityMap.put("division_type","city");//行政区类型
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
            if(cityDate==null){
                 cityMap.put("is_active",1);//是否生效
                 if(CountryOperationType == "新增"){
                    $.queryService.insert("md_division_query", cityMap); 
                 }
            }else{
                //是否修改和失效
                if(CountryOperationType == "修改"){
                    $.queryService.createUpdate("md_division_query").set(cityMap).eq("code", CityCode).eq("division_type","city").eq("type","division").update(); 
                }
            }
         })
            //定义返回数据参数
            respData = common.division_return("200", "接收成功", "success");
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            respData = common.division_return("400", e, "fail");
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        }
        //调用过公共日志接口方法
        common.insertInterfaceLogCommon ($,"tm_interface_log","china_district_division","行政区划中国省市区下发接口",jsonText,respData,"MDM")

    }
}
httpHandlers.china_district_division.user = "DEFAULT.ADMIN"
httpHandlers.china_district_division.transaction = true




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
        $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的中国行政区域
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            if(jsonText === '{}'){
                throw "报文信息为空";
             }
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw "报文信息为空";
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
            map.put("data_source","MDM");//数据来源
            map.put("type","division");//默认行政区域
            map.put("division_type","province");//行政区类型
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
            map.put("refer_id",Mdmid);//外部系统ID
            //==判断数据是否新增、修改等
            var districtDate = $.queryService.select("md_division_query").eq("code", ProvinceCode).eq("division_type","province").eq("type","division").find();
           if(districtDate==null){
               map.put("is_active",1);//是否生效
               if(CountryOperationType == "新增"){
                  $.queryService.insert("md_division_query", map);
               }else{
                 throw "数据不存在，状态错误。请发送新增状态"
               }
            }else{
                //是否修改和失效
                if(CountryOperationType == "修改"){
                    $.queryService.createUpdate("md_division_query").set(map).eq("code", ProvinceCode).eq("division_type","province").eq("type","division").update(); 
                }else if(CountryOperationType == "失效"){
                    $.queryService.createUpdate("md_division_query").set("is_active",0).eq("code", ProvinceCode).eq("division_type","province").eq("type","division").update(); 
                }else{
                    throw "数据已经存在，状态错误。请发送修改或者失效状态" 
                }
            }
        });
            //定义返回数据参数
            respData = common.division_return("200", "接收成功", "success");
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
             respData = common.division_return("400", e, "fail");
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","province_division","行政区划省州郡下发接口",jsonText,respData,"MDM")
    }
}
httpHandlers.province_division.user = "DEFAULT.ADMIN"
httpHandlers.province_division.transaction = true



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
         $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的中国行政区域
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            if(jsonText === '{}'){
                throw "报文信息为空";
             }
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw "报文信息为空";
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
            map.put("data_source","MDM");//数据来源
            map.put("type","division");//默认行政区域
            map.put("division_type","country");//行政区类型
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
            map.put("refer_id",Mdmid);//外部系统ID
            //==判断数据是否新增、修改等
            var districtDate = $.queryService.select("md_division_query").eq("code", CountryCode).eq("division_type","country").eq("type","division").find();
           if(districtDate==null){
               map.put("is_active",1);//是否生效
               if(CountryOperationType == "新增"){
                  $.queryService.insert("md_division_query", map); 
               }    
            }else{
                //是否修改和失效
                if(CountryOperationType == "修改"){
                    $.queryService.createUpdate("md_division_query").set(map).eq("code", CountryCode).eq("division_type","country").eq("type","division").update(); 
                }else if(CountryOperationType == "失效"){
                    $.queryService.createUpdate("md_division_query").set("is_active",0).eq("code", CountryCode).eq("division_type","country").eq("type","division").update(); 
                }else{
                    throw "数据已经存在，状态错误。请发送修改或者失效状态"  
                }
            }
        });
            //定义返回数据参数
             respData = common.division_return("200", "接收成功", "success");
            //返回报文
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            respData = common.division_return("400", e, "fail");
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        }
       //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","country_division","行政区划国家下发接口",jsonText,respData,"MDM")
    }
}
httpHandlers.country_division.user = "DEFAULT.ADMIN"
httpHandlers.country_division.transaction = true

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
