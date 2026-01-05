var DateTimeFormatter = Java.type("java.time.format.DateTimeFormatter");
var LocalDate = Java.type("java.time.LocalDate")
/**
* 费率相关接口--SRM国内陆运费率、国际拖车费率、国际起运港杂等费率下放MTS
* 描述: 1、SRM->IPAAS->TMS; IPAAS下放国内陆运、国际拖车、国际起运港杂等费率及明细等数据
* @param $
* @auth hss 20250107
*/
httpHandlers.srm_to_tms_rate= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========srm_to_tms_rate");
        var jsonText;//接收参数
       var respData = common.hashMap();//返回报文map
       var nameRe=""
        try {
         $.doInNewTransaction(function (status) {
            //获取上游SRM传输过来的费率信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
             if(jsonText === '{}'){
               throw "报文信息为空";
            }
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
         //====1、查询枚举,因为rateName费率名称是变化的===。
         var mjMap = common.hashMap();//费率名称
         var allPricing =common.arrayList();//验证计价方式枚举是否存在
         var mjList = $.queryService.select("choice").in("category","srmAllRate,pricing_method").findAll();
         mjList.forEach(function(mj){
            //查询费率的
            if(mj.category=="srmAllRate"){
               mjMap.put(mj.label,mj.value);
            }
            if(mj.category=="pricing_method"){
               allPricing.add(mj.value);
            }
         });

         //====2、查询一次币种,放入map对比====
         var cyNewlist = common.arrayList();
         var inserCyLits = common.arrayList();//插入表的list
         var cyList = $.queryService.select("rate_currency").findAll();
         cyList.forEach(function(cy){
            cyNewlist.add(cy.code);
         });
         logger.info("cyNewlist=========="+cyNewlist);
          //=========获取json中的参数============
         var rows = JSON.parse(jsonText);
           rows.forEach(function(row){
            var DataList = row.date;//明细
            var gkMap = common.hashMap();
            var syncIdentifier = row.syncIdentifier;//同步标识，暂时不使用---
             nameRe=row.rateName
            if(common.isNullOrEmptyNew(row.rateName)){   throw "费用类型不能为空"; }
            //不同费率，不同必填项判断=====
            common.srm_rate_check_empty($, row, mjMap);//为空判断公共方法
             //=====查询箱型
             var equipmentId;
             var boxCar = $.queryService.select("md_equipment").eq("code",row.equipment).findAll("id","code","name");
             if(boxCar.size()==0){
                 throw "箱/车型["+row.equipment+"]基础数据不存在";
             }
            //=====效验承运商，如果承运商不为空，就效验
            var carrierJc="";
            var carrierCount =common.arrayList();
            if(!common.isNullOrEmptyNew(row.carrierCode)){
                carrierCount = $.queryService.select("md_carrier_query").eq("code",row.carrierCode).findAll("name","id");
               if(carrierCount.size()==0){
                  throw "承运商["+row.carrier+"]基础数据不存在";
               }
               carrierJc= carrierCount[0].name;
            }
             //=====效验起运港，如果起运港不为空，就效验
             var sourePort = common.arrayList()
             var sourePortSql = $.queryService.select("md_port_query")
             if(!common.isNullOrEmptyNew(row.portOfSourceLocationId)){
                 sourePort=sourePortSql.eq("id",row.portOfSourceLocationId).findAll();
               if(sourePort.size()==0){
                  throw "起运港["+row.portOfSourceLocationName+"]基础数据不存在";
               }
            }else{
               if(!common.isNullOrEmptyNew(row.portOfSourceLocationName)){
                   sourePort = sourePortSql.eq("name",row.portOfSourceLocationName).findAll();
                  if(sourePort.size()==0){
                     throw "起运港["+row.portOfSourceLocationName+"]基础数据不存在";
                  }
               }
            }
             //=====效验目的港，如果目的港不为空，就效验
               var destPort = common.arrayList()
               var destPortSql = $.queryService.select("md_port_query")
             if(!common.isNullOrEmptyNew(row.portOfDestLocationId)){
               destPort = destPortSql.eq("id",row.portOfDestLocationId).findAll();
               if(destPort.size()==0){
                  throw "目的港["+row.portOfDestLocationName+"]基础数据不存在";
               }
            }else{
               if(!common.isNullOrEmptyNew(row.portOfDestLocationName)){
                  destPort = destPortSql.eq("name",row.portOfDestLocationName).findAll();
                  if(destPort.size()==0){
                     throw "目的港["+row.portOfDestLocationName+"]基础数据不存在";
                  }
               }
            }
             //=====效验始发地，如果始发地不为空，就效验
              var orgAddress=common.arrayList();
              var orgSelect= $.queryService.select("md_location_all");
             if(!common.isNullOrEmptyNew(row.sourceLocationId)){
                orgAddress = orgSelect.eq("id",row.sourceLocationId).findAll();
               if(orgAddress.size()==0){
                  throw "始发地["+row.sourceLocationName+"]基础数据不存在";
               }
            }else{
               if(!common.isNullOrEmptyNew(row.sourceLocationName)){
                  orgAddress = orgSelect.eq("name",row.sourceLocationName).findAll();
                  if(orgAddress.size()==0){
                     throw "始发地["+row.sourceLocationName+"]基础数据不存在";
                  }
               }
            }
            var orgDistrictCheck=common.arrayList();
            var orgCityCheck=common.arrayList();
            if (orgAddress.size() <= 0) {
              //无始发地数据，但未报错，则代表是城市到城市、区县到区县的费率
              if (!common.isNullOrEmpty(row.sourceLocationDistrict)) {
                //区县不为空，则检查区县基础数据
                orgDistrictCheck = $.queryService.select("md_district_query").eq("name", row.sourceLocationDistrict).findAll();
                if (orgDistrictCheck.size() <= 0) {
                  throw "始发区县["+row.sourceLocationDistrict+"]基础数据不存在";
                }
              }else if (!common.isNullOrEmpty(row.sourceLocationCity)) {
                //城市不为空，则检查城市基础数据
                orgCityCheck = $.queryService.select("md_city_query").eq("name", row.sourceLocationCity).findAll();
                if (orgCityCheck.size() <= 0) {
                  throw "始发城市["+row.sourceLocationDistrict+"]基础数据不存在";
                }
              }
            }
             //=====效验目的地，如果目的地不为空，就效验
             var destAddress = common.arrayList();
             var destSelect =$.queryService.select("md_location_all");
             if(!common.isNullOrEmptyNew(row.destLocationId)){
                destAddress = destSelect.eq("id",row.destLocationId).findAll();
               if(destAddress.size()==0){
                  throw "目的地["+row.destLocationName+"]基础数据不存在";
               }
            }else{
               if(!common.isNullOrEmptyNew(row.destLocationName)){
                   destAddress = destSelect.eq("name",row.destLocationName).findAll();
                  if(destAddress.size()==0){
                     throw "目的地["+row.destLocationName+"]基础数据不存在";
                  }
               }
            }
            var destDistrictCheck=common.arrayList();
            var destCityCheck=common.arrayList();
            if (destAddress.size() <= 0) {
              //无目的地数据，但未报错，则代表是城市到城市、区县到区县的费率
              if (!common.isNullOrEmpty(row.destLocationDistrict)) {
                //区县不为空，则检查区县基础数据
                destDistrictCheck = $.queryService.select("md_district_query").eq("name", row.destLocationDistrict).findAll();
                if (destDistrictCheck.size() <= 0) {
                  throw "目的区县["+row.destLocationDistrict+"]基础数据不存在";
                }
              }else if (!common.isNullOrEmpty(row.destLocationCity)) {
                //城市不为空，则检查城市基础数据
                destCityCheck = $.queryService.select("md_city_query").eq("name", row.destLocationCity).findAll();
                if (destCityCheck.size() <= 0) {
                  throw "目的城市["+row.destLocationCity+"]基础数据不存在";
                }
              }
            }
            //====明细数据=====
             DataList.forEach(function(lin){
                //=====调用公共方法把明细价格，放入头表====
               common.srm_update_basic_rate($, lin, mjMap, row.rateName, gkMap, boxCar);
            });
         //时间判断
          var effectiveDate = row.effectiveDate;
          var expirationDate = row.expirationDate;
          if(row.effectiveDate.length<=10){
             effectiveDate = row.effectiveDate+" 00:00:00";
          }
          if(row.expirationDate.length<=10){
              expirationDate = row.expirationDate+" 00:00:00";
          }
         //===========更新标识信息，业务判断============
            gkMap.put("srm_id",row.srmId);//SRM唯一标识
            gkMap.put("data_source","SRM");//数据来源
            gkMap.put("execute_bu",row.executeBu);//执行BU(事业部)
            gkMap.put("rate_geo_desc",row.rateGeoDesc);//标号
            gkMap.put("carrier_code",common.isNullOrEmptyNew(row.carrierCode)==true?"":row.carrierCode);//承运商code
            gkMap.put("carrier",common.isNullOrEmptyNew(carrierJc)==true?"":carrierJc);//承运商名称
            gkMap.put("carrier_id",carrierCount.size()==0?"":carrierCount[0].id);
            gkMap.put("effective_date",row.effectiveDate==null?"":common.parseDateTime(effectiveDate, "yyyy/MM/dd HH:mm:ss"));//生效时间
            gkMap.put("expiration_date",row.expirationDate==null?"":common.parseDateTime(expirationDate, "yyyy/MM/dd HH:mm:ss"));//失效时间
            gkMap.put("shipowner",common.isNullOrEmptyNew(row.shipowner)==true?"":row.shipowner);//船公司
            //车型
            equipmentId=boxCar.get(0).id;
            gkMap.put("equipment_id",equipmentId);//车型/箱型ID
            gkMap.put("equipment",row.equipment);//车型/箱型
            gkMap.put("rate_type",common.isNullOrEmptyNew(row.rateType)==true?"":row.rateType);//费率类型
            gkMap.put("channel",common.isNullOrEmptyNew(row.channel)==true?"":row.channel);//销售类型
            //报价方式
            var quotationForm = "";
            if(row.quotationForm=="物流招标"){quotationForm="1"}
            else if(row.quotationForm=="物流询价"){quotationForm="2"}
            else if(row.quotationForm=="物流竞价"){quotationForm="6"}
            else if(row.quotationForm=="船约"){quotationForm="3"}
            else if(row.quotationForm=="商务谈判"){quotationForm="7"}
            gkMap.put("quotation_form",quotationForm);//报价方式
            //判断多式联运
             var multimodalTransport = "";
            if(row.multimodalTransport=="驳船"){multimodalTransport="barge"}
            else if(row.multimodalTransport=="陆改铁含短驳"){multimodalTransport="land_to_railway"}
            else if(row.multimodalTransport=="陆改水含短驳"){multimodalTransport="land_to_water"}
            else if(row.multimodalTransport=="全程拖车"){multimodalTransport="road"}
            else if(row.multimodalTransport=="第六港"){multimodalTransport="sixth_port"}
            else if(row.multimodalTransport=="内装"){multimodalTransport="interior"}
            logger.info("orgAddress起始地为"+common.toJson(orgAddress))
            logger.info("destAddress目的地为"+common.toJson(destAddress))
            logger.info("sourePort起始港为"+common.toJson(sourePort))
            logger.info("destPort目的港为"+common.toJson(destPort))
            gkMap.put("multimodal_transport",common.isNullOrEmptyNew(row.multimodalTransport)==true?"":multimodalTransport);//多式联运
            gkMap.put("source_location_id",orgAddress.size()>0?orgAddress[0].id:null);//始发地ID
            gkMap.put("source_location_name",orgAddress.size()>0?orgAddress[0].name:null);//始发地
            gkMap.put("source_location_country",orgAddress.size()>0?orgAddress[0].country:null);//始发国
            gkMap.put("source_location_district",orgAddress.size()>0?orgAddress[0].district:(orgDistrictCheck.size()>0?orgDistrictCheck[0].name:null));//始发地区县
            gkMap.put("source_location_city",orgAddress.size()>0?orgAddress[0].city:(orgCityCheck.size()>0?orgCityCheck[0].name:null));//始发地城市
            gkMap.put("dest_location_id",destAddress.size()>0?destAddress[0].id:null);//目的地ID
            gkMap.put("dest_location_name",destAddress.size()>0?destAddress[0].name:null);//目的地
            gkMap.put("dest_location_country",destAddress.size()>0?destAddress[0].country:null);//目的国
            gkMap.put("dest_location_district",destAddress.size()>0?destAddress[0].district:(destDistrictCheck.size()>0?destDistrictCheck[0].name:null));//目的地区县
            gkMap.put("dest_location_city",destAddress.size()>0?destAddress[0].city:(destCityCheck.size()>0?destCityCheck[0].name:null));//目的地城市
            gkMap.put("transifer_location_id",common.isNullOrEmptyNew(row.transiferLocationId)==true?"":row.transiferLocationId);//中转地ID
            gkMap.put("transifer_location",common.isNullOrEmptyNew(row.transiferLocation)==true?"":row.transiferLocation);//中转地
            gkMap.put("port_of_source_location_id",sourePort.size()>0?sourePort[0].id:null);//起运港ID
            gkMap.put("port_of_source_location_name",sourePort.size()>0?sourePort[0].name:null);//起运港
            gkMap.put("port_of_dest_location_id",destPort.size()>0?destPort[0].id:null);//目的港ID
            gkMap.put("port_of_dest_location_name",destPort.size()>0?destPort[0].name:null);//目的港
            gkMap.put("is_high_speed",common.isNullOrEmptyNew(row.isHighspeed)==true?"":row.isHighspeed);//是否高速
            gkMap.put("is_transit",common.isNullOrEmptyNew(row.isTransit)==true?"":row.isTransit);//是否中转
            gkMap.put("goods_description",common.isNullOrEmptyNew(row.goodsDescription)==true?"":row.goodsDescription);//货物说明
            gkMap.put("goods_unit",common.isNullOrEmptyNew(row.goodsUnit)==true?"":row.goodsUnit);//单位
            gkMap.put("number",common.isNullOrEmptyNew(row.number)==true?0:row.number);//需求数量
            gkMap.put("quotation_description",common.isNullOrEmptyNew(row.quotationEscription)==true?"":row.quotationEscription);//报价说明
            gkMap.put("remark",common.isNullOrEmptyNew(row.remark)==true?"":row.remark);//备注
            gkMap.put("rate_name",row.rateName);//类型
            gkMap.put("rate_status",row.rateStatus);//费率状态
            gkMap.put("attribute1",common.isNullOrEmptyNew(row.attribute1)==true?"":row.attribute1);//备用字段1
            gkMap.put("attribute2",common.isNullOrEmptyNew(row.attribute2)==true?"":row.attribute2);//备用字段2
            gkMap.put("attribute3",common.isNullOrEmptyNew(row.attribute3)==true?"":row.attribute3);//备用字段3
            gkMap.put("currency",DataList.length>0?DataList[0].currency:"");//币种
            gkMap.put("bidding_number",common.isNullOrEmptyNew(row.biddingNumber)==true?"":row.biddingNumber);//招标单号

              //根据同步标识，进行更新或者新增
              var dataM = $.queryService.select("tm_basic_rate").eq("srm_id",row.srmId).findAll("id");
              var mianId;//主表id
            //头数据新增
            if(dataM.size()==0){//==新增==
                //====根据承运商新增费率标识===========
                //250709 gaoyang 费率标识改用srmID赋值
                gkMap.put("rate_mark", row.srmId);
                // common.srm_rate_carrier_mark ($, row.carrierCode, carrierJc, gkMap);

               $.queryService.insert("tm_basic_rate",gkMap);
               mianId = gkMap.id
             }else{//====更新===
              $.queryService.createUpdate("tm_basic_rate").set(gkMap).eq("srm_id", row.srmId).update();
              mianId = dataM.get(0).id;
            }
              logger.info("====mianId====="+mianId)
             //====明细数据=====
              DataList.forEach(function(aux){
                //====公共字段判断====
                if(common.isNullOrEmptyNew(aux.price)){
                  throw "价格不能为空";
               }else if(common.isNullOrEmptyNew(aux.currency)){
                  throw "币种不能为空";
               }else if(common.isNullOrEmptyNew(aux.pricingMethod)){
                  throw "计价方式不能为空";
               }
               //根据不同类型查询
              var costType = common.isNullOrEmptyNew(aux.costType)==true?"":aux.costType;
              var detailMap = common.hashMap();
              //判断唯一性
              var linesM;
              var selects = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",mianId);
               if((row.rateName== mjMap.get("国内陆运费率") || row.rateName== mjMap.get("国际拖车费率"))){
                 linesM = selects.eq("equipment",row.equipment).findAll("id");
                 if(row.rateName== mjMap.get("国内陆运费率")){
                    costType="单车运费"
                 }else if(row.rateName== mjMap.get("国际拖车费率")){
                    costType="内陆运费"
                 }
               }else{
                 if(common.isNullOrEmptyNew(aux.costType)){throw "费用类型不能为空";}
                 linesM = selects.eq("cost_type",costType).findAll("id");
               }
               detailMap.put("cost_type",costType);//费用类型
               detailMap.put("equipment_id",equipmentId);//车型/箱型ID
               detailMap.put("equipment",row.equipment);//车型/箱型
               detailMap.put("price",aux.price);//价格
               detailMap.put("custom_arg2",common.isNullOrEmpty(aux.price1)?0:aux.price1)
               detailMap.put("custom_arg3",common.isNullOrEmpty(aux.price2)?0:aux.price2)
               detailMap.put("custom_arg4",common.isNullOrEmpty(aux.price3)?0:aux.price3)
               detailMap.put("custom_arg5",common.isNullOrEmpty(aux.price4)?0:aux.price4)
               detailMap.put("custom_arg6",common.isNullOrEmpty(aux.price5)?0:aux.price5)
               detailMap.put("custom_arg7",common.isNullOrEmpty(aux.price6)?0:aux.price6)
               detailMap.put("custom_arg8",common.isNullOrEmpty(aux.price7)?0:aux.price7)
               //验证币种基础数据
               var currencyS=aux.currency;
               if(cyNewlist.indexOf(currencyS) === -1){
                  throw "币种["+aux.currency+"]基础数据不存在";
               }
               detailMap.put("currency",currencyS);//币种
               //判断计价方式
               if(allPricing.indexOf(aux.pricingMethod) === -1){
                  throw "计价方式["+aux.pricingMethod+"]枚举不存在"
               }
               detailMap.put("custom_arg1",aux.pricingMethod);//计价方式
               detailMap.put("data_source","SRM");//数据来源
               detailMap.put("basic_rate_id",mianId);//主表关联
               detailMap.put("code",row.equipment==""?costType:row.equipment);//所有箱型和类型
               detailMap.put("execute_bu",row.executeBu);//执行BU(事业部)

               if(linesM.size()==0 ) {
                  $.queryService.insert("tm_basic_line_rate",detailMap);

               }else{
                $.queryService.createUpdate("tm_basic_line_rate").set(detailMap).eq("id", linesM.get(0).id).update();

               }
              });
          });
          //插入货币表
         // $.queryService.batchInsert("rate_currency",inserCyLits);
         });
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("data",'');
          respData.put("msg",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));

      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("data",'');
             respData.put("msg",'调用失败:'+e);
            httpResponse.addHeader('Content-Type', 'application/json');
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","srm_to_tms_rate",nameRe,jsonText,respData,"SRM")
   }
}
httpHandlers.srm_to_tms_rate.user = "DEFAULT.ADMIN"
httpHandlers.srm_to_tms_rate.transaction = true

//====根据承运商新增费率标识=====
common.srm_rate_carrier_mark =function ($, carrierCode, carrierJcName, gkMap) {
   var rateMarkId
   if(carrierCode!=null){//判断是否有承运商
      var pj =  carrierCode + '-' +carrierJcName +'-'+gkMap.currency;
      var carrSql= "select * from (select rate_mark,ROW_NUMBER() OVER(ORDER BY rate_mark DESC) as rn from tri_tm_basic_rate where carrier_code = '"+carrierCode+"' and rate_mark like '"+pj+"-%' and currency='"+gkMap.currency+"' and  data_source!='TMS4' ) where rn = 1"
      var markList = $.queryService.jdbcTemplate.queryForList(carrSql);
      //var markList=$.queryService.select("tm_basic_rate").eq("carrier_code",carrierCode).orderBy("rate_mark", "DESC").findAll("rate_mark");
      if (markList.length > 0) {
         var markDate = markList[0].rate_mark.toString().split('-');
         var markIndex = parseInt(markDate[markDate.length-1]) + 1;
         rateMarkId = carrierCode + '-' +carrierJcName +'-'+gkMap.currency+'-'+ common.PrefixInteger(markIndex,6);
         gkMap.put("rate_mark", rateMarkId)
      }else {
         rateMarkId = carrierCode + '-' +carrierJcName +'-'+gkMap.currency+'-' + '000001';
         gkMap.put("rate_mark", rateMarkId)
      }
   }else{//如果不存在承运商
      var pjCode = 'localCharge-'+ gkMap.currency;
      logger.info("pjCode=="+pjCode)
      var carrSql= "select * from (select rate_mark,ROW_NUMBER() OVER(ORDER BY rate_mark DESC) as rn from tri_tm_basic_rate where  rate_mark like '"+pjCode+"-%' and currency='"+gkMap.currency+"' and data_source!='TMS4' ) where rn = 1 "
      var markList = $.queryService.jdbcTemplate.queryForList(carrSql);
      //var markList=$.queryService.select("tm_basic_rate").llike("rate_mark", "localCharge-").orderBy("rate_mark", "DESC").findAll("rate_mark");
      if (markList.length > 0) {
        var markDate = markList[0].rate_mark.toString().split('-');
        var markIndex = parseInt(markDate[markDate.length-1]) + 1;
          logger.info("markIndex=="+markIndex)
         rateMarkId = 'localCharge-' + gkMap.currency+'-' + common.PrefixInteger(markIndex,6);
          logger.info("rateMarkId=="+rateMarkId)
         gkMap.put("rate_mark", rateMarkId)
      }else {
         rateMarkId = 'localCharge-' + gkMap.currency+'-' + '000001';
         gkMap.put("rate_mark", rateMarkId)
      }
   }

}

//====为空判断=====
common.srm_rate_check_empty =function ($, map, mjMap) {
   if(map.rateName!= mjMap.get("国内陆运费率") && map.rateName!= mjMap.get("国际起运港港杂费")
      && map.rateName!= mjMap.get("国际拖车费率") && map.rateName!= mjMap.get("国际运费(海、陆、空)")
   && map.rateName!= mjMap.get("国际目的港费用")){
       throw "非陆运、拖车、港杂、海陆空、目的港运费或费用rateName名称错误";
   }
    //公共判断部分
     if (common.isNullOrEmptyNew(map.srmId)) {
         throw "SRM唯一标识不能为空";
      } else if(common.isNullOrEmptyNew(map.rateGeoDesc)){
         throw "标号不能为空";
      }else if(map.rateName!= mjMap.get("国际起运港港杂费") && map.rateName!= mjMap.get("国际拖车费率")){
         if(common.isNullOrEmptyNew(map.carrierCode)){
            throw "承运商Code不能为空";
         }
         if(common.isNullOrEmptyNew(map.carrier)){
            throw "承运商名称不能为空";
          }
      }else if(common.isNullOrEmptyNew(map.effectiveDate)){
         throw "生效时间不能为空";
      }else if(common.isNullOrEmptyNew(map.expirationDate)){
         throw "失效时间不能为空";
      }else if(common.isNullOrEmptyNew(map.executeBu)){
         throw "事业部不能为空";
      }else if(common.isNullOrEmptyNew(map.rateStatus)){
         throw "费率状态不能为空";
      }
      if(common.isNullOrEmptyNew(map.equipment)){
         throw "箱/车型不能为空";
       }
       //有就效验，无则不要效验
       if(!common.isNullOrEmptyNew(map.channel)){
         if(map.channel!="DISTRIBUTION" && map.channel!="UTILITY" && map.channel!="COMMON"){
            throw "销售类型错误,必须是DISTRIBUTION、UTILITY、COMMON"
         }
      }else if(!common.isNullOrEmptyNew(map.quotationForm)){
         if(map.quotationForm!="物流招标" && map.quotationForm!="物流询价" && map.quotationForm!="物流竞价" && map.quotationForm!="商务谈判" && map.quotationForm!="船约"){
            throw "报价方式错误,必须是物流招标、物流询价、物流竞价、商务谈判、船约"
         }
      }
      //====非公共，单独判断部分=====
      if(map.rateName== mjMap.get("国内陆运费率")){
          if(common.isNullOrEmptyNew(map.isHighspeed)){
            throw "是否高速不能为空";
         }
         //始发地、始发地城市、始发地区县、目的地、目的地城市、目的地区县，不能同时为空
         if(common.isNullOrEmptyNew(map.sourceLocationName) && common.isNullOrEmptyNew(map.sourceLocationCity) &&
         common.isNullOrEmptyNew(map.sourceLocationDistrict) && common.isNullOrEmptyNew(map.destLocationName) &&
         common.isNullOrEmptyNew(map.destLocationCity) && common.isNullOrEmptyNew(map.destLocationDistrict)){
            throw "始发地、始发地城市、始发地区县、目的地、目的地城市、目的地区县，不能全部同时为空";
         }
         //始发地不为空时，目的地也不能为空
         if(!common.isNullOrEmptyNew(map.sourceLocationName) && common.isNullOrEmptyNew(map.destLocationName)){
            throw "始发地不为空时，目的地也不能为空";
         }else if(common.isNullOrEmptyNew(map.sourceLocationName) && !common.isNullOrEmptyNew(map.destLocationName)){
            throw "目的地不为空时，始发地也不能为空";
         }
          //始发地城市不为空时，目的地城市也不能为空
          if(!common.isNullOrEmptyNew(map.sourceLocationCity) && common.isNullOrEmptyNew(map.destLocationCity)){
            throw "始发地城市不为空时，目的地城市也不能为空";
         }else if(common.isNullOrEmptyNew(map.sourceLocationCity) && !common.isNullOrEmptyNew(map.destLocationCity)){
            throw "目的地城市不为空时，始发地城市也不能为空";
         }
          //始发地区县不为空时，目的地区县也不能为空
          if(map.executeBu!='ESBU'){
              if(!common.isNullOrEmptyNew(map.sourceLocationDistrict) && common.isNullOrEmptyNew(map.destLocationDistrict)){
                  throw "始发地区县不为空时，目的地区县也不能为空";
              }else if(common.isNullOrEmptyNew(map.sourceLocationDistrict) && !common.isNullOrEmptyNew(map.destLocationDistrict)){
                  throw "目的地不区县为空时，始发地区县也不能为空";
              }
          }

      }else if(map.rateName== mjMap.get("国际拖车费率")){
          if(common.isNullOrEmptyNew(map.multimodalTransport)){
            throw "多式联运不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationName)){
            throw "起运港不能为空";
          }/*else if(common.isNullOrEmptyNew(map.sourceLocationName)){
            throw "始发地不能为空";
          }*/

      }else if(map.rateName==  mjMap.get("国际起运港港杂费")){
         if(common.isNullOrEmptyNew(map.portOfSourceLocationId)){
            throw "起运港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationName)){
            throw "起运港不能为空";
          }
      }else if(map.rateName== mjMap.get("国际运费(海、陆、空)")){
         if(common.isNullOrEmptyNew(map.portOfSourceLocationId)){
            throw "起运港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationName)){
            throw "起运港不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfDestLocationId)){
            throw "目的港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfDestLocationName)){
            throw "目的港不能为空";
          }
      }else if(map.rateName== mjMap.get("国际目的港费用")){
         if(common.isNullOrEmptyNew(map.portOfDestLocationId)){
            throw "目的港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfDestLocationName)){
            throw "目的港不能为空";
          }
      }
}


//====查询明细数据，并把明细数据放入头表=====
common.srm_update_basic_rate=function ($, map, mjMap, rateName, gkMap, boxCar) {
   var equipmentName = boxCar.size()==0?"":boxCar.get(0).code
   var code = common.isNullOrEmptyNew(map.costType)==true?equipmentName:map.costType;
      if(common.isNullOrEmptyNew(map.price)){
         throw "价格不能为空";
      }
     //====非公共，单独判断部分=====
     if(rateName== mjMap.get("国内陆运费率")){
         gkMap.put("price", common.isNullOrEmpty(map.price)?0:map.price)
         gkMap.put("price1", common.isNullOrEmpty(map.price1)?0:map.price1)
         gkMap.put("price2", common.isNullOrEmpty(map.price2)?0:map.price2)
         gkMap.put("price3", common.isNullOrEmpty(map.price3)?0:map.price3)
         gkMap.put("price4", common.isNullOrEmpty(map.price4)?0:map.price4)
         gkMap.put("price5", common.isNullOrEmpty(map.price5)?0:map.price5)
         gkMap.put("price6", common.isNullOrEmpty(map.price6)?0:map.price6)
         gkMap.put("price7", common.isNullOrEmpty(map.price7)?0:map.price7)
         if(code == "4M2平板"){   gkMap.put("4m2_flat", map.price)
         }else if(code == "6M8平板"){ gkMap.put("6m8_flat", map.price)
         }else if(code == "9M6平板"){ gkMap.put("9m6_flat", map.price)
         }else if(code == "13M平板"){ gkMap.put("13m_flat", map.price)
         }else if(code == "13M75平板"){ gkMap.put("13m75_flat", map.price)
         }else if(code == "17M5平板"){ gkMap.put("17m5_flat", map.price)
         }else if(code == "4M2厢车"){ gkMap.put("4m2_box", map.price)
         }else if(code == "6M8厢车"){ gkMap.put("6m8_box", map.price)
         }else if(code == "9M6厢车"){ gkMap.put("9m6_box", map.price)
         }else if(code == "13M厢车"){ gkMap.put("13m_box", map.price)
         }else if(code == "16M5厢车"){ gkMap.put("16m5_box", map.price)
         }else if(code == "17M5厢车"){ gkMap.put("17m5_box", map.price)
         }else if(code == "6M8飞翼"){  gkMap.put("6m8_wing", map.price)
         }else if(code == "9M6飞翼"){ gkMap.put("9m6_wing", map.price)
         }else if(code == "13M飞翼"){ gkMap.put("13m_wing", map.price)
         }else if(code == "16M5飞翼"){ gkMap.put("16m5_wing", map.price)
         }else if(code == "17M5飞翼"){ gkMap.put("17m5_wing", map.price)
         }else if(code == "4M2危化品车"){ gkMap.put("4m2_ddanger", map.price)
         }else if(code == "6M8危化品车"){ gkMap.put("6m8_danger", map.price)
         }else if(code == "6M8恒温车"){ gkMap.put("6m8_ct", map.price)
         }else if(code == "9M6恒温车"){ gkMap.put("9m6_ct", map.price)
         }else if(code == "配载"){ gkMap.put("stowage", map.price)
         }else if(code == "公路按托"){ gkMap.put("gl_pallet", map.price)
         }else if(code == "公铁按托"){ gkMap.put("gt_pallet", map.price)
         }else if(code == "公水按托"){ gkMap.put("gs_pallet", map.price)
         }else if(code == "大件车13M75(储能柜)"){ gkMap.put("13m75_cn", map.price)
         }else if(code == "大件车13M75(吊具+储能柜)"){ gkMap.put("13m75_cn_dj", map.price)
         }else if(code == "大件车17M5(储能柜)"){ gkMap.put("17m5_cn", map.price)
         }else if(code == "大件车17M5(吊具+储能柜)"){ gkMap.put("17m5_cn_dj", map.price)
         }else if(code == "＜4.2m(专车)"){ gkMap.put("4m2_zc", map.price)
         }else{
            throw "非国内陆运费率的类型";
         }
   }else if(rateName== mjMap.get("国际拖车费率")){
      if(code == "20GP"){ gkMap.put("20gp", map.price)
      }else if(code == "20DC"){ gkMap.put("20dc", map.price)
      }else if(code == "20RF"){ gkMap.put("20rf", map.price)
      }else if(code == "20OT"){ gkMap.put("20ot", map.price)
      }else if(code == "20FR"){ gkMap.put("20fr", map.price)
      }else if(code == "40GP"){ gkMap.put("40gp", map.price)
      }else if(code == "40DC"){ gkMap.put("40dc", map.price)
      }else if(code == "40HC"){ gkMap.put("40hc", map.price)
      }else if(code == "40HQ"){ gkMap.put("40hq", map.price)
      }else if(code == "40RF"){ gkMap.put("40rf", map.price)
      }else if(code == "40RH"){ gkMap.put("40rh", map.price)
      }else if(code == "40OT"){ gkMap.put("40ot", map.price)
      }else if(code == "40FR"){  gkMap.put("40fr", map.price)
      }else if(code == "45GP"){ gkMap.put("45gp", map.price)
      }else if(code == "45HC"){ gkMap.put("45hc", map.price)
      }else if(code == "45RF"){ gkMap.put("45rf", map.price)
      }else if(code == "45RH"){ gkMap.put("45rh", map.price)
      }else if(code == "LCL"){ gkMap.put("lcl", map.price)
      }else if(code == "AIR"){ gkMap.put("air", map.price)
      }else if(code == "框架箱"){ gkMap.put("large", map.price)
      }else{
         throw "非国际拖车费率的类型";
      }
   }else if(rateName==  mjMap.get("国际起运港港杂费")){
      if(code == "报关费"){ gkMap.put("customs_charges", map.price)
      }else if(code == "THC"){ gkMap.put("thc", map.price)
      }else if(code == "订舱费"){ gkMap.put("booking_fees", map.price)
      }else if(code == "文件费"){ gkMap.put("doc_fees", map.price)
      }else if(code == "封志"){ gkMap.put("seal_fees", map.price)
      }else if(code == "VGM"){ gkMap.put("vgm", map.price)
      }else if(code == "舱单费"){ gkMap.put("manifest_fees", map.price)
      }else if(code == "安保费"){ gkMap.put("security_fees", map.price)
      }else if(code == "港杂费"){ gkMap.put("port_charges", map.price)
      }else if(code == "进场费"){ gkMap.put("slotting_fees", map.price)
      }else if(code == "起运港单柜费用"){ gkMap.put("per_container_fees", map.price)
      }else if(code == "起运港单票费用"){ gkMap.put("per_vote_fees", map.price)
      }else{
         throw "非国际起运港港杂费的类型";
      }
   }else if(rateName== mjMap.get("国际运费(海、陆、空)")){
      if(code == "海运费单价"){ gkMap.put("sea_container_fees", map.price)
      }else if(code == "海运单票费用"){ gkMap.put("sea_vote_fees", map.price)
      }else if(code == "空运费"){ gkMap.put("air_unit_price", map.price)
      }else if(code == "空运单票费用"){ gkMap.put("air_single_vote", map.price)
      }else if(code == "国际陆运单柜费用"){ gkMap.put("land_unit_price", map.price)
      }else if(code == "国际陆运单票费用"){ gkMap.put("land_single_vote", map.price)
      }else if(code == "国际铁路单柜费用"){ gkMap.put("rail_unit_price", map.price)
      }else if(code == "国际铁路单票费用"){ gkMap.put("rail_single_vote", map.price)
      }else if(code == "操作费"){ gkMap.put("operation_fees", map.price)
      }else{
         throw "非国际运费的类型";
      }
   }else if(rateName== mjMap.get("国际目的港费用")){
      if(code == "目的港单柜费用"){ gkMap.put("dest_per_container", map.price)
      }else if(code == "目的港单票费用"){ gkMap.put("dest_per_bl", map.price)
      }else if(code == "目的港拖车单价"){ gkMap.put("dest_trailer_fees", map.price)
      }else if(code == "目的港拖车单票"){ gkMap.put("dest_trailer_per", map.price)
      }else{
         throw "非国际目的港费用的类型";
      }
   }
}
