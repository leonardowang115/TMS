/**
* WMS装车结果反馈TMS接口
* 描述: 1、WMS->IPAAS->TMS; IPAAS下放装车结果反馈数据
* @param $
* @auth hss 20241226
*/
httpHandlers.loading_results= {
    post: function ($, httpRequest, httpResponse) {
        var logger = common.getLogger("===========loading_results");
        var jsonText;//接收参数
        //返回报文map
        var respData = common.hashMap()
        try {
            var map = common.hashMap();
            //获取上游IPAAS传输过来的装车结果信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
            var rows = JSON.parse(jsonText);         
            rows.forEach(function(row){
            //=========获取json中的参数============
            if (common.isNullOrEmptyNew(row.syncIdentifier)) { throw "同步标识不能为空";} 
            if(common.isNullOrEmptyNew(row.outNo)){ throw "出库单号不能为空";}
            if(common.isNullOrEmptyNew(row.palletNO)){  throw "上游单据号不能为空"; }
            if(common.isNullOrEmptyNew(row.lineId)){  throw "物料行号不能为空"; }
            if(common.isNullOrEmptyNew(row.productCode)){ throw "料号不能为空";}
            if(common.isNullOrEmptyNew(row.productName)){ throw "货物品名不能为空"; }
            //无TMS运单号时,必填: 供应商包运;
            if(common.isNullOrEmptyNew(row.shipmentNo)){
               if(common.isNullOrEmptyNew(row.distributionMode)){ throw "运单号为空时，配送方式不能为空"; }
               if(common.isNullOrEmptyNew(row.executeBu)){ throw "运单号为空时，BU不能为空";}
               if(common.isNullOrEmptyNew(row.project)){ throw "运单号为空时，项目号不能为空";}
               if(common.isNullOrEmptyNew(row.batchNo)){ throw "运单号为空时，批次号不能为空"; }
               if(common.isNullOrEmptyNew(row.equipment)){  throw "运单号为空时，车型/箱型不能为空"; }
               if(common.isNullOrEmptyNew(row.truckNo)){ throw "运单号为空时，车牌不能为空"; }
               if(common.isNullOrEmptyNew(row.driverName)){ throw "运单号为空时，司机姓名不能为空"; }
               if(common.isNullOrEmptyNew(row.driveTel)){ throw "运单号为空时，司机电话不能为空"; }
               if(common.isNullOrEmptyNew(row.destLocationDetail)){ throw "运单号为空时，送货地详细地址不能为空";}
               if(common.isNullOrEmptyNew(row.packageType)){ throw "运单号为空时，包装类型不能为空"; }
               if(common.isNullOrEmptyNew(row.totalWeight)){ throw "运单号为空时，毛重不能为空"; }
               if(common.isNullOrEmptyNew(row.volumePerPallet)){ throw "运单号为空时，体积不能为空"; }
               if(common.isNullOrEmptyNew(row.length)){ throw "运单号为空时，长不能为空"; }
               if(common.isNullOrEmptyNew(row.width)){ throw "运单号为空时，宽不能为空"; }
               if(common.isNullOrEmptyNew(row.height)){ throw "运单号为空时，高不能为空";}
            }
         //===========更新标识信息，业务判断============
        var gkMap = common.hashMap();//反馈结果map
            gkMap.put("srm_num",row.srmNum);//上游单据号
            gkMap.put("out_no",row.outNo);//出库单号
            gkMap.put("pallet_no",row.palletNO);//上游单据号
            gkMap.put("so",row.so);;//SO
            gkMap.put("so_line",row.so_line);//SO行号
            gkMap.put("shipper_no",row.shipperNo);//发货方
            gkMap.put("source_location_name",row.sourceLocationName);//提货地名称
            gkMap.put("source_location_detail",row.sourceLocationDetail);//提货地详细地址
            gkMap.put("recipient_no",row.recipientNo);//收货方
            gkMap.put("dest_location_name",row.destLocationName);//送货地名称
            gkMap.put("dest_location_detail",row.destLocationDetail);//送货地详细地址
            gkMap.put("package_type",row.packageType);//包装类型
            gkMap.put("total_weight",row.totalWeight);//毛重
            gkMap.put("volume_per_pallet",row.volumePerPallet);//体积
            gkMap.put("length",row.length);//长
            gkMap.put("width",row.width);//宽
            gkMap.put("height",row.height);//高
            gkMap.put("data_source","WMS");//数据来源
            gkMap.put("execute_bu",row.executeBu); //BU
            gkMap.put("shipment_no",row.shipmentNo); //运单号
            gkMap.put("project",row.project); //项目号
      
            //查询运单号：
            var shipmentData = $.queryService.select("tm_shipment").eq("shipment_no",row.shipmentNo).findAll("id");
            gkMap.put("shipment_id",shipmentData.size()==0?"":shipmentData.get(0).id); //运单id
            //====查询数据是否存在===
            var loadingId;
            var data = $.queryService.select("tm_loading_result").eq("srm_num",row.srmNum).findAll("id");
             if(data.size()==0){
               loadingId= gkMap.id;//获取id
                $.queryService.insert("tm_loading_result",gkMap);

             }else{
               loadingId= data.get(0).id;
               $.queryService.createUpdate("tm_loading_result").set(gkMap).eq("srm_num", row.srmNum).update(); 

             }
             logger.info("loadingId=============="+loadingId)
             //=========新建明细数据===========
             var lineMap = common.hashMap();
                 lineMap.put("loading_result_id",loadingId);//头表id
                 lineMap.put("line_id",row.lineId);//物料行号
                 lineMap.put("product_code",row.productCode);//料号
                 lineMap.put("product_name",row.productName);//货物品名
                 lineMap.put("item_goods",row.itemGoods);//零件号
                 lineMap.put("packing_specification",row.packingSpecification);//包装规格
                 lineMap.put("weight_per",row.weightPer);//单支重量
                 lineMap.put("qty",row.qty);//出库数量
                 lineMap.put("net_weight",row.netWeight);//净重
                 lineMap.put("gross_weight",row.grossWeight);//毛重
                 
             //====查询参与者联系人数据是否存在，根据手机号+客户参与者查询===
             var dataM = $.queryService.select("tm_loading_result_line").eq("line_id",row.lineId).eq("loading_result_id",loadingId).count();
            if(row.syncIdentifier=="I" && dataM > 0){
               throw "新增状态下，["+row.srmNum+"]托盘对应的物料行号已存在["+row.lineId+"]";
            }
            if(row.syncIdentifier=="U" && dataM == 0){
               throw "更新状态下，["+row.srmNum+"]托盘对应的物料行号不存在["+row.lineId+"]";
            }
             if(dataM==0){
                $.queryService.insert("tm_loading_result_line",lineMap);
             }else{
                $.queryService.createUpdate("tm_loading_result_line").set(lineMap).eq("line_id", row.lineId).eq("loading_result_id",loadingId).update(); 
             }     
         })
          //定义返回数据参数
          respData.put("code",'200');
          respData.put("data",'success');
          respData.put("msg",'调用成功');
         //返回报文
         httpResponse.addHeader('Content-Type', 'application/json');
         httpResponse.writer.println(common.toJson(respData));
      } catch (e) {
            logger.info("错误信息~~~~~~~~~~~~~~~~~~~~~" + e);
            //构造返回数据
             respData.put("code","400");
             respData.put("data",'faile');
             respData.put("msg",'调用失败:'+e);
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","loading_results"," WMS装车结果反馈TMS接口",jsonText,respData,"WMS")
    }
}
httpHandlers.loading_results.user = "DEFAULT.ADMIN"
httpHandlers.loading_results.transaction = true

 /* 暂时不用头信息===
   gkMap.put("shipment_no",row.shipmentNo); //运单号
   gkMap.put("distribution_mode",row.distributionMode); //配送方式
   gkMap.put("execute_bu",row.executeBu); //BU
   gkMap.put("order_type",row.orderType); //订单类型
   gkMap.put("business_type",row.businessType); //业务类型
   gkMap.put("project",row.project); //邮编
   gkMap.put("batch_no",row.batchNo); //批次号
   gkMap.put("agent",row.agent); //承运商
   gkMap.put("equipment",row.equipment);//车型/箱型
   gkMap.put("truck_no",row.truckNo);//车牌
   gkMap.put("driver_name",row.driverName); //司机姓名
   gkMap.put("drive_tel",row.driveTel); //司机电话
   gkMap.put("attribute1",row.attribute1); //备用字段
   gkMap.put("attribute2",row.attribute2); //备用字段
   gkMap.put("attribute3",row.attribute3);//备用字段
   gkMap.put("data_source","WMS");//数据来源
*/