/**
* 交通港--交通岗下发接口
* 描述: 1、MDM->IPAAS->TMS; IPAAS下放交通港的基础信息
* @param $
* @auth hss 20241107
*/
httpHandlers.port_address = {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========port_address");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库位信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.httpHandlers.message_is_null")
            }
            var rows = JSON.parse(jsonText);
            var DataList = rows.Data;
            DataList.forEach(function(row){
                  //=========获取json中的参数============
            var MdMid = row.MDMID;//MDMID
            var PortMDMcode = row.PortMDMcode;	//港口代码
            var PortCode = row.PortCode;//港口编码
            var PortEnglishname = row.PortEnglishname;//港口英文名称
            var Originalnameofport = row.Originalnameofport;//港口原名称
            var PortChinesename = row.PortChinesename;//港口中文名称
            var SeaLandAir = row.SeaLandAir;//海/陆/空 port_type
            var Route = row.Route;//航线
            var AttributeSplicing = row.AttributeSplicing;//拼接显示
            var TimeZone = row.TimeZone;//时区
            var CountryCode  = row.CountryCode;//国家区域编码
            var CountryNameEn = row.CountryName_EN;//国家区域英文名称
            var CountryNameCn = row.CountryName_CN;//国家区域中文名称
            var ProvinceName = row.ProvinceName;//省州郡
            var CityName = row.CityName;//市名称
            var IsActive = row.IsActive;//有效/失效
            var DeactiveTime = row.DeactiveTime;//失效日期
         //===========更新标识信息，业务判断============
         // 3、根据同步标识符执行操作
         if(IsActive=='有效'){IsActive=1}else{IsActive=0}
         if(SeaLandAir=="空"){ 
             SeaLandAir="空港";
          }else if(SeaLandAir=="海"){
             SeaLandAir="海港";
          }else if(SeaLandAir=="陆"){
             SeaLandAir="陆港";
         }else{
            SeaLandAir="其他港口类型";
         }
         var gkMap = common.hashMap();//交通港map
              gkMap.put("refer_id",MdMid); //MDMID
              gkMap.put("port_code",PortCode); //港口编码（国际）
              gkMap.put("code",PortMDMcode); //港口编码
              gkMap.put("name",PortEnglishname); //名称
              gkMap.put("english_name",Originalnameofport); //英文全称
              gkMap.put("full_name",AttributeSplicing); //拼接显示
              gkMap.put("port_type",SeaLandAir); //港口类型
              gkMap.put("route",Route); //航线
              gkMap.put("country_code",CountryCode); //国家区域编码
              gkMap.put("country",CountryNameCn); //国家区域中文名称
              gkMap.put("province",ProvinceName); //省州郡
              gkMap.put("city",CityName); //城市
              gkMap.put("time_zone",TimeZone);//时区
              gkMap.put("is_active",IsActive); //是否启用
              gkMap.put("type","port"); //港口类别(port)
              gkMap.put("data_source","MDM");//数据来源
            //====查询港口数据是否存在===
            var data = $.queryService.select("md_location").eq("refer_id",MdMid).count();
             if(data==0){
                $.queryService.insert("md_port_query",gkMap);

             }else{
               $.queryService.createUpdate("md_port_query").set(gkMap).eq("refer_id", MdMid).update(); 

             }
         })
          //定义返回数据参数
          respData.put("Result",'200');
          respData.put("Message",'操作成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));
            
      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("msg","操作失败"+e);
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","port_address","交通岗下发接口",jsonText,respData,"MDM")
    }
}
httpHandlers.port_address.user = "DEFAULT.ADMIN"