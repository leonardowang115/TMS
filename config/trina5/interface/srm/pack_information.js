/**
* 装箱资料--SRM装箱资料表下放接口
* 描述: 1、SRM->IPAAS->TMS; IPAAS下放装箱资料以及明细等数据
* @param $
* @auth hss 20241114
*/
httpHandlers.pack_information= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========pack_information");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
         $.doInNewTransaction(function (status) {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库位信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
            logger.info("jsonText============:"+jsonText)
            var row = JSON.parse(jsonText); 
            //=========获取json中的参数============
            var syncIdentifier = row.syncIdentifier;//同步标识
            var srmId = row.srmId;//SRM唯一标识
            var palletNumber = row.palletNumber;//系统单据号-托盘号
            var businessType = row.businessType;//业务类型
            var projectCode = row.projectCode;//项目编码
            var projectName = row.projectName;//项目名称
            var batchNo = row.batchNo;//批次
            var siteNo = row.siteNo;//地块
            var supplier = row.supplier;//供应商
            var sourceLocationName = row.sourceLocationName;//提货地址
            var number = row.number;//集装箱/车数
            var equipment = row.equipment;//车型/箱型
            var packageType = row.packageType;//包装类型
            var totalWeight = row.totalWeight;//毛重/按件
            var volumePerPallet = row.volumePerPallet;//体积
            var length = row.length;//长
            var width = row.width;//宽
            var height = row.height;//高
            var plasticPackagingMaterial= row.plasticPackagingMaterial;//塑料包材含量
            var attribute1 = row.attribute1;//备用字段
            var attribute2 = row.attribute2;//备用字段
            var attribute3 = row.attribute3;//备用字段
            var qty = row.qty;//件数
            var packingListNo = row.packingListNo;//装箱单号
            var specification = row.specification;//规格

            var DataList = row.data;//明细数据
            logger.info("=====palletNumber===="+palletNumber)
            //判断数据是否为空
            if (common.isNullOrEmptyNew(srmId)) {
               throw "SRM唯一标识不能为空";
            } else if(common.isNullOrEmptyNew(palletNumber)){
               throw "托盘号不能为空";
            }else if(common.isNullOrEmptyNew(businessType)){
               throw "业务类型不能为空";
            }else if(common.isNullOrEmptyNew(projectName)){
                throw "项目名称不能为空";
             }else if(common.isNullOrEmptyNew(packageType)){
                throw "包装类型不能为空";
             }else if(common.isNullOrEmptyNew(length)){
                throw "长不能为空";
             }else if(common.isNullOrEmptyNew(width)){
                throw "宽不能为空"
             }else if(common.isNullOrEmptyNew(height)){
                throw "高不能为空";
             }else if(common.isNullOrEmptyNew(sourceLocationName)){
                throw "供应商提货地址不能为空";
             }else if(common.isNullOrEmptyNew(packingListNo)){
               throw "装箱单号不能为空";
            }else if(common.isNullOrEmptyNew(qty)){
               throw "件数不能为空";
            }
         //===========更新标识信息，业务判断============
         var gkMap = common.hashMap();
              gkMap.put("srm_id",srmId); //SRM唯一标识
              gkMap.put("pallet_number",palletNumber); //系统单据号-托盘号
              gkMap.put("project_code",projectCode); //项目编码
              gkMap.put("project_name",projectName); //项目名称
              gkMap.put("batch_no",batchNo); //批次
              gkMap.put("site_no",common.isNullOrEmptyNew(siteNo)==true?"":siteNo); //地块
              gkMap.put("supplier",supplier); //供应商
              gkMap.put("source_destination",sourceLocationName); //提货地址(详细地址)
              gkMap.put("number",number); //集装箱/车数
              gkMap.put("equipment",equipment);//车型/箱型
              gkMap.put("package_type",packageType); //包装类型
              gkMap.put("total_weight",totalWeight); //毛重/按件
              gkMap.put("volume_per_pallet",volumePerPallet); //体积
              gkMap.put("length",length); //长
              gkMap.put("width",width);//长
              gkMap.put("height",height);//高
              gkMap.put("plastic_packaging_material",plasticPackagingMaterial);//塑料包材含量
              gkMap.put("data_source","SRM");//数据来源
              gkMap.put("execute_bu","TBU");//默认bo
              gkMap.put("qty",qty);//件数,默认1
              gkMap.put("packing_list_no",packingListNo);//件数,默认1
              if(common.isNullOrEmptyNew(specification)){
                gkMap.put("specification",length+"*"+width+"*"+height);//规格
              }else{
                gkMap.put("specification",specification);//规格
              }
             
              //判断订单类型
              var orderType="";
              if(businessType.indexOf("国内") !== -1){
                  orderType="国内支架"
              }
               if(businessType.indexOf("国外") !== -1){
                  orderType="国际支架"
              }
               gkMap.put("order_type",orderType); //业务类型
              //===获取总净重===
              common.pack_information_totle($, DataList, gkMap);
              //根据同步标识，进行更新或者新增
              var mianId;//主表id
              var dataM = $.queryService.select("tm_pack_information").eq("srm_id",srmId).findAll("id");
              if(syncIdentifier=="I"){//==新增==
                  if(dataM.size()>0){
                      throw "新增状态下，托盘号已存在";
                  }
                $.queryService.insert("tm_pack_information",gkMap);
                mianId=gkMap.id;
              }else if(syncIdentifier=="U"){//==更新==
                  if(dataM.size()==0){
                     throw "更新状态下，托盘号不存在，请先发送新增"; 
                  }
                $.queryService.createUpdate("tm_pack_information").set(gkMap).eq("srm_id", srmId).update(); 
                //更新状态下: 明细是重新发送，原数据需要全部删除。重新插入。
                $.queryService.delete("tm_pack_information_line").eq("pack_information_id", dataM.get(0).id).execute();
                mianId=dataM.get(0).id;
              }
              logger.info("====mianId====="+mianId)
             //====明细数据=====
              DataList.forEach(function(row){
                if(common.isNullOrEmptyNew(row.lineId)){
                    throw "行id不能为空";
                 }else if(common.isNullOrEmptyNew(row.itemGoods)){
                    throw "料号不能为空";
                 }else if(common.isNullOrEmptyNew(row.qty)){
                    throw "数量不能为空";
                 }else if(common.isNullOrEmptyNew(row.nw)){
                    throw "净重不能为空";
                 }else if(common.isNullOrEmptyNew(row.gw)){
                    throw "毛重不能为空";
                 }else if(common.isNullOrEmptyNew(row.weightPer)){
                    throw "单支重量不能为空";
                 }
                 var detailMap = common.hashMap();
                     detailMap.put("line_id",row.lineId);//行
                     detailMap.put("product_name",row.productName);//料号（货物品名）
                     detailMap.put("item_goods",row.itemGoods);//零件号
                     detailMap.put("packing_specification",row.packingSpecification);//包装规格
                     detailMap.put("weight_per",row.weightPer);//单支重量
                     detailMap.put("qty",row.qty);//数量
                     detailMap.put("net_weight",row.nw);//净重  
                     detailMap.put("gross_weight",row.gw);//毛重
                     detailMap.put("data_source","SRM");//数据来源
                     detailMap.put("pack_information_id",mianId);//主表关联
                 $.queryService.insert("tm_pack_information_line",detailMap);

              });  
        })          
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
    common.insertInterfaceLogCommon ($,"tm_interface_log","pack_information","SRM装箱资料接口下放",jsonText,respData,"SRM")
    }
}
httpHandlers.pack_information.user = "DEFAULT.ADMIN"
httpHandlers.pack_information.transaction = true

//获取总净重
common.pack_information_totle = function ($, list, gkMap) {
   var totle=0;
   list.forEach(function(row){
      totle+=row.nw;//净重  
   })
   gkMap.put("net_weight",totle);//总净重  
}