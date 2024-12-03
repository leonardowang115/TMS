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
            var map = common.hashMap();
            //获取上游IPAAS传输过来的仓库库位信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.httpHandlers.message_is_null")
            }
            logger.info("jsonText============:"+jsonText)
            var row = JSON.parse(jsonText); 
            //=========获取json中的参数============
            var syncIdentifier = row.syncIdentifier;//同步标识
            var srmId = row.srmId;//SRM唯一标识
            var palletNumber = row.palletNumber;//系统单据号-托盘号
            var businessType = row.businessType;//业务类型
            var projectCode = row.projectCode;//项目编码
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
            var DataList = row.data;//明细数据
            logger.info("=====palletNumber===="+palletNumber)
            //判断数据是否为空
            if (common.isNullOrEmptyNew(srmId)) {
               throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.srm_id")
            } else if(common.isNullOrEmptyNew(palletNumber)){
               throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.pallet_mumber")
            }else if(common.isNullOrEmptyNew(businessType)){
               throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.business_type")
            }else if(common.isNullOrEmptyNew(projectCode)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.project_code")
             }else if(common.isNullOrEmptyNew(packageType)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.package_type")
             }else if(common.isNullOrEmptyNew(totalWeight)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.total_weight")
             }else if(common.isNullOrEmptyNew(volumePerPallet)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.volume_per_pallet")
             }else if(common.isNullOrEmptyNew(length)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.length")
             }else if(common.isNullOrEmptyNew(width)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.width")
             }else if(common.isNullOrEmptyNew(height)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.height")
             }else if(common.isNullOrEmptyNew(supplier)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.supplier")
             }else if(common.isNullOrEmptyNew(sourceLocationName)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.source_location_name")
             }
         //新增业务，判断提货地是否存在(详细地址)12/03
         var orgLocation = $.queryService.select("md_location").eq("description",sourceLocationName).count();
         if(orgLocation==0){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.source_location_name_empty")
         }
         //===========更新标识信息，业务判断============
         var gkMap = common.hashMap();
              gkMap.put("srm_id",srmId); //SRM唯一标识
              gkMap.put("pallet_number",palletNumber); //系统单据号-托盘号
              gkMap.put("project_code",projectCode); //项目编码
              gkMap.put("batch_no",batchNo); //批次
              gkMap.put("site_no",siteNo); //地块
              gkMap.put("supplier",supplier); //供应商
              gkMap.put("source_location_name",sourceLocationName); //提货地址
              gkMap.put("number",number); //集装箱/车数
              gkMap.put("equipment",equipment);//车型/箱型
              gkMap.put("package_type",packageType); //包装类型
              gkMap.put("total_weight",totalWeight); //毛重/按件
              gkMap.put("volume_per_allet",volumePerPallet); //体积
              gkMap.put("length",length); //长
              gkMap.put("width",width);//长
              gkMap.put("height",height);//高
              gkMap.put("plastic_packaging_material",plasticPackagingMaterial);//塑料包材含量
              gkMap.put("data_source","SRM");//数据来源
              gkMap.put("business_type","销售业务");//业务类型
              //判断订单类型
              var orderType;
              if(businessType=="国内"){
                  orderType="国内支架"
              }else if(businessType=="国际"){
                  orderType="国际支架"
              }
               gkMap.put("order_type",orderType); //业务类型
            
              //根据同步标识，进行更新或者新增
              var mianId;//主表id
              var dataM = $.queryService.select("tm_pack_information").eq("srm_id",srmId).findAll("id");
              if(syncIdentifier=="I"){//==新增==
                  if(dataM.size()>0){
                      throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.new_status");
                  }
                $.queryService.insert("tm_pack_information",gkMap);
                mianId=gkMap.id;
              }else if(syncIdentifier=="U"){//==更新==
                  if(dataM.size()==0){
                     throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.update_status"); 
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
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.line_id")
                 }else if(common.isNullOrEmptyNew(row.itemGoods)){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.product_name")
                 }else if(common.isNullOrEmptyNew(row.qty)){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.qty")
                 }else if(common.isNullOrEmptyNew(row.nw)){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.nw")
                 }else if(common.isNullOrEmptyNew(row.gw)){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.gw")
                 }else if(common.isNullOrEmptyNew(row.weightPer)){
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.weight_per")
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
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","pack_information","SRM装箱资料接口下放",jsonText,respData,"SRM")
    }
}
httpHandlers.pack_information.user = "DEFAULT.ADMIN"

