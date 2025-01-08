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
       // try {
            //获取上游SRM传输过来的费率信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
         //logger.info("jsonText============:"+jsonText)
         var rows = JSON.parse(jsonText);        
           rows.forEach(function(row){
            //=========获取json中的参数============
            var syncIdentifier = row.syncIdentifier;//同步标识
            if(common.isNullOrEmptyNew(row.rateName)){   throw "费用类型不能为空"; }
            //不同费率，不同必填项判断=====
            common.srm_rate_check_empty($, row);//为空判断公共方法

         //===========更新标识信息，业务判断============
          var gkMap = common.hashMap();
            gkMap.put("srm_id",row.srmId);//SRM唯一标识
            gkMap.put("data_source","SRM");//数据来源
            gkMap.put("execute_bu",row.executeBu);//执行BU(事业部)
            gkMap.put("rate_geo_desc",row.rateGeoDesc);//标号
            gkMap.put("carrier_code",common.isNullOrEmptyNew(row.carrierCode)==true?"":row.carrierCode);//承运商code
            gkMap.put("carrier",common.isNullOrEmptyNew(row.carrier)==true?"":row.carrier);//承运商名称
            gkMap.put("effective_date",row.effectiveDate);//生效时间
            gkMap.put("expiration_date",row.expirationDate);//失效时间
            gkMap.put("shipowner",common.isNullOrEmptyNew(row.shipowner)==true?"":row.shipowner);//船公司
            gkMap.put("equipment_id",common.isNullOrEmptyNew(row.equipmentId)==true?"":row.equipmentId);//车型/箱型ID
            gkMap.put("equipment",common.isNullOrEmptyNew(row.equipment)==true?"":row.equipment);//车型/箱型
            gkMap.put("rate_type",row.rateType);//费率类型
            gkMap.put("channel",common.isNullOrEmptyNew(row.channel)==true?"":row.channel);//销售类型
            gkMap.put("quotation_form",row.quotationForm);//报价方式
            gkMap.put("multimodal_transport",row.multimodalTransport);//多式联运
            gkMap.put("source_location_id",common.isNullOrEmptyNew(row.sourceLocationId)==true?"":row.sourceLocationId);//始发地ID
            gkMap.put("source_location_name",common.isNullOrEmptyNew(row.sourceLocationName)==true?"":row.sourceLocationName);//始发地
            gkMap.put("source_location_district",common.isNullOrEmptyNew(row.sourceLocationDistrict)==true?"":row.sourceLocationDistrict);//始发地区县
            gkMap.put("source_location_city",common.isNullOrEmptyNew(row.sourceLocationCity)==true?"":row.sourceLocationCity);//始发地城市
            gkMap.put("dest_location_id",common.isNullOrEmptyNew(row.destLocationId)==true?"":row.destLocationId);//目的地ID
            gkMap.put("dest_location_name",common.isNullOrEmptyNew(row.destLocationName)==true?"":row.destLocationName);//目的地
            gkMap.put("dest_location_district",common.isNullOrEmptyNew(row.destLocationDistrict)==true?"":row.destLocationDistrict);//目的地区县
            gkMap.put("dest_location_city",common.isNullOrEmptyNew(row.destLocationCity)==true?"":row.destLocationCity);//目的地城市
            gkMap.put("transifer_location_id",common.isNullOrEmptyNew(row.transiferLocationId)==true?"":row.transiferLocationId);//中转地ID
            gkMap.put("transifer_location",common.isNullOrEmptyNew(row.transiferLocation)==true?"":row.transiferLocation);//中转地
            gkMap.put("port_of_source_location_id",common.isNullOrEmptyNew(row.portOfSourceLocationId)==true?"":row.portOfSourceLocationId);//起运港ID
            gkMap.put("port_of_source_location_name",common.isNullOrEmptyNew(row.portOfSourceLocationName)==true?"":row.portOfSourceLocationName);//起运港
            gkMap.put("port_of_dest_location_id",common.isNullOrEmptyNew(row.portOfDestLocationId)==true?"":row.portOfDestLocationId);//目的港ID
            gkMap.put("port_of_dest_location_name",common.isNullOrEmptyNew(row.portOfDestLocationName)==true?"":row.portOfDestLocationName);//目的港
            gkMap.put("is_high_speed",row.isHighspeed);//是否高速
            gkMap.put("is_transit",row.isTransit);//是否中转
            gkMap.put("goods_description",row.goodsDescription);//货物说明
            gkMap.put("goods_unit",common.isNullOrEmptyNew(row.goodsUnit)==true?"":row.goodsUnit);//单位
            gkMap.put("number",row.number);//需求数量
            gkMap.put("quotation_escription",common.isNullOrEmptyNew(row.quotationEscription)==true?"":row.quotationEscription);//报价说明
            gkMap.put("remark",row.remark);//备注
            gkMap.put("rate_status",row.rate_status);//费率状态
            gkMap.put("attribute1",row.attribute1);//备用字段1
            gkMap.put("attribute2",row.attribute2);//备用字段2
            gkMap.put("attribute3",row.attribute3);//备用字段3
            
              //根据同步标识，进行更新或者新增
              var mianId;//主表id
              var dataM = $.queryService.select("tm_basic_rate").eq("srm_id",row.srmId).findAll("id");
              if(syncIdentifier=="I"){//==新增==
                  if(dataM.size()>0){
                      throw "新增状态下, SRM唯一标识["+row.srmId+"]已存在";
                  }
                $.queryService.insert("tm_basic_rate",gkMap);
                mianId=gkMap.id;
              }else if(syncIdentifier=="U"){//==更新==
                  if(dataM.size()==0){
                     throw "更新状态下, SRM唯一标识["+row.srmId+"]不存在，请先发送新增数据"; 
                  }
                $.queryService.createUpdate("tm_basic_rate").set(gkMap).eq("srm_id", row.srmId).update(); 
                mianId=dataM.get(0).id;
              }
              logger.info("====mianId====="+mianId)
             //====明细数据=====
             var DataList = row.date;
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
              var equipmentId = common.isNullOrEmptyNew(aux.equipmentId)==true?"":aux.equipmentId;
              var equipment = common.isNullOrEmptyNew(aux.equipment)==true?"":aux.equipment;
              //判断唯一性
              var linesM,typeName;
              var selects = $.queryService.select("tm_basic_line_rate").eq("basic_rate_id",mianId);
               if((row.rateName=="国内陆运费率" || row.rateName=="国际拖车费率")){
                  if(common.isNullOrEmptyNew(aux.equipment)){ throw "车型/箱型不能为空";}
                 linesM = selects.eq("equipment",equipment).findAll("id");
                 typeName= equipment;
               }else{
                  if(common.isNullOrEmptyNew(aux.costType)){throw "费用类型不能为空";}
                 linesM = selects.eq("cost_type",costType).findAll("id");
                 typeName= costType;
               }
               var detailMap = common.hashMap();
               detailMap.put("cost_type",costType);//费用类型
               detailMap.put("equipment_id",equipmentId);//车型/箱型ID
               detailMap.put("equipment",equipment);//车型/箱型
               detailMap.put("price",aux.price);//价格
               detailMap.put("currency",aux.currency);//币种
               detailMap.put("pricing_method",aux.pricingMethod);//计价方式
               detailMap.put("data_source","SRM");//数据来源
               detailMap.put("basic_rate_id",mianId);//主表关联
               detailMap.put("execute_bu",row.executeBu);//执行BU(事业部)
               if(syncIdentifier=="I" ) {
                  if(linesM.size()>0){
                     throw "新增状态下, 明细["+typeName+"]已存在";
                  }
                  $.queryService.insert("tm_basic_line_rate",detailMap);
               }else if(syncIdentifier=="U" ){
                  if(dataM.size()==0){
                     throw "更新状态下, 明细["+typeName+"]不存在，请先发送新增数据"; 
                  }
                  $.queryService.createUpdate("tm_basic_rate").set(detailMap).eq("id", linesM.get(0).id).update(); 
               }
               
              });
            });   
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("data",'');
          respData.put("msg",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));
            
     /* } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("data",'');
             respData.put("msg",'调用失败:'+e);
            httpResponse.writer.println(common.toJson(respData));
        }*/
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","srm_to_tms_rate","SRM国内国际费率",jsonText,respData,"SRM")
   }
}
httpHandlers.srm_to_tms_rate.user = "DEFAULT.ADMIN"
httpHandlers.srm_to_tms_rate.transaction = true

//====为空判断=====
common.srm_rate_check_empty =function ($, map) {
    //公共判断部分
     if (common.isNullOrEmptyNew(map.syncIdentifier)) {
         throw "同步标识不能为空";
      }else if (common.isNullOrEmptyNew(map.srmId)) {
         throw "SRM唯一标识不能为空";
      } else if(common.isNullOrEmptyNew(map.rateGeoDesc)){
         throw "标号不能为空";
      }else if(map.rateName!="国际起运港杂费" && common.isNullOrEmptyNew(map.carrierCode)){
         logger.info("====222222222222222=========")
         throw "承运商Code不能为空";
      }else if(common.isNullOrEmptyNew(map.effectiveDate)){
         throw "生效时间不能为空";
      }else if(common.isNullOrEmptyNew(map.expirationDate)){
         throw "失效时间不能为空";
      }else if(common.isNullOrEmptyNew(map.executeBu)){
         throw "事业部不能为空";
      }else if(common.isNullOrEmptyNew(map.rateType)){
         throw "费率类型不能为空";
      }else if(common.isNullOrEmptyNew(map.quotationForm)){
         throw "报价方式不能为空"
      }else if(common.isNullOrEmptyNew(map.rateStatus)){
         throw "费率状态不能为空";
      }
      //====非公共，单独判断部分=====
      if(map.rateName=="国内陆运费率"){
         if(common.isNullOrEmptyNew(map.isHighspeed)){
            throw "是否高速不能为空";
         }else if(common.isNullOrEmptyNew(map.isTransit)){
            throw "是否中转不能为空";
         }else if(common.isNullOrEmptyNew(map.channel)){
            throw "销售类型不能为空";
         }
      }else if(map.rateName=="国际拖车费率"){
          if(common.isNullOrEmptyNew(map.carrier)){
            throw "承运商不能为空";
          }else if(common.isNullOrEmptyNew(map.multimodalTransport)){
            throw "多式联运不能为空";
          }else if(common.isNullOrEmptyNew(map.sourceLocationName)){
            throw "始发地不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationName)){
            throw "起运港不能为空";
          }
      }else if(map.rateName=="国际起运港杂费"){
        if(common.isNullOrEmptyNew(map.equipment)){
            throw "箱型不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationId)){
            throw "起运港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationName)){
            throw "起运港不能为空";
          }
      }else if(map.rateName=="国际运费(海、陆、空)"){
          if(common.isNullOrEmptyNew(map.equipment)){
            throw "箱型不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationId)){
            throw "起运港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfSourceLocationName)){
            throw "起运港不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfDestLocationId)){
            throw "目的港ID不能为空";
          }else if(common.isNullOrEmptyNew(map.portOfDestLocationName)){
            throw "目的港  不能为空";
          }else if(common.isNullOrEmptyNew(map.carrier)){
            throw "承运商不能为空";
          }
      }else if(map.rateName=="国际目的港费用"){
         if(common.isNullOrEmptyNew(map.equipment)){
            throw "箱型/车型不能为空";
          }else if(common.isNullOrEmptyNew(map.sourceLocationCity)){
            throw "发货城市不能为空";
          }else if(common.isNullOrEmptyNew(map.sourceLocationCountry)){
            throw "发货国不能为空";
          }else if(common.isNullOrEmptyNew(map.destLocationCity)){
            throw "目的城市不能为空";
          }else if(common.isNullOrEmptyNew(map.destLocationCountry)){
            throw "目的国不能为空";
          }else if(common.isNullOrEmptyNew(map.carrier)){
            throw "承运商不能为空";
          }
      }
}