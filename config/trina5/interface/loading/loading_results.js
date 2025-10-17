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
         $.doInNewTransaction(function (status) {
            //获取上游IPAAS传输过来的装车结果信息
             jsonText = common.streamUtils.copyToString(httpRequest.getInputStream(), common.charsets.UTF_8);
           //logger.info("==============jsonText================" + jsonText)
            //增加报文原始信息存储
            if (common.isNullOrEmptyNew(jsonText)) {
               throw "报文信息为空";
            }
            var rows = JSON.parse(jsonText);         
          rows.forEach(function(head){
            var hRepeatMap = {};

            //=========获取json中的参数============
            if (common.isNullOrEmptyNew(head.syncIdentifier)) { throw "同步标识不能为空";}
            logger.info("================"+common.isNullOrEmptyNew(head.shipmentNo))
            if(common.isNullOrEmptyNew(head.shipmentNo)){
               if(common.isNullOrEmptyNew(head.distributionMode)){ throw "运单号为空时，配送方式不能为空"; }
               if(common.isNullOrEmptyNew(head.executeBu)){ throw "运单号为空时，BU不能为空";}
               if(common.isNullOrEmptyNew(head.project)){ throw "运单号为空时，项目号不能为空";}
/*
               if(common.isNullOrEmptyNew(head.batchNo)){ throw "运单号为空时，批次号不能为空"; }
*/
               if(common.isNullOrEmptyNew(head.equipment)){  throw "运单号为空时，车型/箱型不能为空"; }
               if(common.isNullOrEmptyNew(head.truckNo)){ throw "运单号为空时，车牌不能为空"; }
               if(common.isNullOrEmptyNew(head.driverName)){ throw "运单号为空时，司机姓名不能为空"; }
               if(common.isNullOrEmptyNew(head.driveTel)){ throw "运单号为空时，司机电话不能为空"; }
            }
         //查询运单号：
         var shipmentData = $.queryService.select("tm_shipment").eq("shipment_no",head.shipmentNo).findAll("id","carrier_id","carrier","inco_term","shipment_type","order_release_id");
         var dest_shipmentData=common.arrayList()
         if(shipmentData.size()>0 && shipmentData[0].inco_term && shipmentData[0].inco_term.indexOf("D")==0){
             dest_shipmentData=$.queryService.select("tm_shipment").eq("order_release_id",shipmentData[0].order_release_id).eq("shipment_type","4").findAll("id","carrier_id","carrier","inco_term","shipment_type","shipment_no");
         }
         logger.info("目的段运单为"+common.toJson(dest_shipmentData))
         var podMap = common.hashMap();//回单map
            podMap.put("shipment_no",dest_shipmentData.size()>0?dest_shipmentData[0].shipment_no:head.shipmentNo); //运单号
            podMap.put("shipment_id",dest_shipmentData.size()>0?dest_shipmentData[0].id:(shipmentData.size()==0?"":shipmentData.get(0).id)); //id
            podMap.put("execute_bu",head.executeBu==null?"TBU":head.executeBu); 
            podMap.put("distribution_mode",common.isNullOrEmptyNew(head.distributionMode)==true?"":head.distributionMode); //配送方式
            podMap.put("business_type",head.businessType); //业务类型
            podMap.put("order_type",head.orderType); //订单类型
            podMap.put("project",head.project); //项目号
            podMap.put("batch_no",common.isNullOrEmptyNew(head.batchNo)==true?"":head.batchNo); //批次号
            podMap.put("carrier_id",shipmentData.size()==0?"":shipmentData.get(0).carrier_id); //承运商ID
            podMap.put("servprov_name",common.isNullOrEmptyNew(head.agent)==true?"":head.agent); //承运商
            podMap.put("equipment",head.equipment);//车型/箱型
            //如果车辆信息为空，则获取运单上的信息
            var truckNo=shipmentData.size()==0?"":shipmentData.get(0).truck_no;
            var driverName=shipmentData.size()==0?"":shipmentData.get(0).driver_name;
            var driveTel=shipmentData.size()==0?"":shipmentData.get(0).driver_tel;
            podMap.put("truck_no",common.isNullOrEmptyNew(head.truckNo)==true?truckNo:head.truckNo);//车牌
            podMap.put("driver_name",common.isNullOrEmptyNew(head.driverName)==true?driverName:head.driverName); //司机姓名
            podMap.put("driver_tel",common.isNullOrEmptyNew(head.driveTel)==true?driveTel:head.driveTel); //司机电话
            podMap.put("attribute1",common.isNullOrEmptyNew(head.attribute1)==true?"":head.attribute1); //备用字段
            podMap.put("attribute2",common.isNullOrEmptyNew(head.attribute2)==true?"":head.attribute2); //备用字段
            podMap.put("attribute3",common.isNullOrEmptyNew(head.attribute3)==true?"":head.attribute3);//备用字段
            podMap.put("delivery_number",common.isNullOrEmptyNew(head.deliveryNumber)==true?"":head.deliveryNumber);//备用字段

              podMap.put("data_source","WMS");
            
          var DataList = head.data;//明细数据
          var result =common.hashMap();
          DataList.forEach(function(row){
            var newHeadMap = common.hashMap();
            //无TMS运单号时,必填: 供应商包运;
            if(common.isNullOrEmptyNew(row.outNo)){ throw "出库单号不能为空";}
            if(common.isNullOrEmptyNew(row.palletNO)){  throw "上游单据号不能为空"; }
            if(common.isNullOrEmptyNew(row.lineId)){  throw "物料行号不能为空"; }
            if(common.isNullOrEmptyNew(row.productCode)){ throw "料号不能为空";}
            if(common.isNullOrEmptyNew(row.productName)){ throw "货物品名不能为空"; }
            if(common.isNullOrEmptyNew(head.shipmentNo)){
               if(common.isNullOrEmptyNew(row.destLocationDetail)){ throw "运单号为空时，送货地详细地址不能为空";}
               if(common.isNullOrEmptyNew(row.packageType)){ throw "运单号为空时，包装类型不能为空"; }
               if(common.isNullOrEmptyNew(row.totalWeight)){ throw "运单号为空时，毛重不能为空"; }
               if(common.isNullOrEmptyNew(row.volumePerPallet)){ throw "运单号为空时，体积不能为空"; }
               if(common.isNullOrEmptyNew(row.length)){ throw "运单号为空时，长不能为空"; }
               if(common.isNullOrEmptyNew(row.width)){ throw "运单号为空时，宽不能为空"; }
               if(common.isNullOrEmptyNew(row.height)){ throw "运单号为空时，高不能为空";}
            }           
           //===========更新标识信息，业务判断============
           //查询始发地和目的地
           var orgList = $.queryService.select("md_location").eq("description",row.sourceLocationDetail).findAll("id","name");
           var destList = $.queryService.select("md_location").eq("description",row.destLocationDetail).findAll("id","name");
           var sourceName = row.sourceLocationName;
           var destName = row.destLocationName;
           if(common.isNullOrEmptyNew(row.sourceLocationName)){
              sourceName=orgList.size()==0?"":orgList.get(0).name;
           }
           if(common.isNullOrEmptyNew(row.destLocationName)){
              destName=destList.size()==0?"":destList.get(0).name;
           }
            //1、出来回单信息表
            newHeadMap.put("pod_no",row.outNo); //回单信息
            newHeadMap.put("source_location_name",sourceName); //始发地名称
            newHeadMap.put("dest_location_name",destName); //目的地
            newHeadMap.putAll(podMap);
            var podId,pod_count=0,podId2;
            var podDate = $.queryService.select("tm_lw_pod").eq("pod_no",row.outNo).eq("shipment_no",podMap.shipment_no).findAll("id","sign_status");
            //先插入签收回单表
            if(podDate.size()==0){
                var newHeadMap2=common.hashMap()
                if(dest_shipmentData.size()>0){
                    //赋值一份回单数据到拖车段
                    newHeadMap2.putAll(podMap);
                    newHeadMap2.put("shipment_no",head.shipmentNo); //运单号
                    newHeadMap2.put("shipment_id",shipmentData.size()==0?"":shipmentData.get(0).id); //id
                    newHeadMap2.put("pod_no",row.outNo); //回单信息
                    newHeadMap2.put("source_location_name",sourceName); //始发地名称
                    newHeadMap2.put("dest_location_name",destName); //目的地
                    $.queryService.insert("tm_lw_pod",newHeadMap2);
                    podId2=newHeadMap2.id
                }
                $.queryService.insert("tm_lw_pod",newHeadMap);

               podId = newHeadMap.id;//获取id
            }else{
               podId= podDate.get(0).id;
               if(podDate.get(0).sign_status!=null && podDate.get(0).sign_status!=""){
                  throw "出库单"+head.outNo+"已经开始签收中,无法调整"
                }
               if(dest_shipmentData.size()>0){
                   var pod_data2=$.queryService.select("tm_lw_pod").eq("pod_no",row.outNo).eq("shipment_no",head.shipmentNo).findAll("id","sign_status");
                   podId2=pod_data2.get(0).id
                   if(pod_data2.get(0).sign_status!=null && pod_data2.get(0).sign_status!=""){
                       throw "出库单"+head.outNo+"已经开始签收中,无法调整"
                   }
                   newHeadMap.remove("shipment_no");
                   newHeadMap.remove("shipment_id");
                   $.queryService.createUpdate("tm_lw_pod").set(newHeadMap).eq("pod_no", row.outNo).update();
               }else{
                   $.queryService.createUpdate("tm_lw_pod").set(newHeadMap).eq("pod_no", row.outNo).update();
               }
            }
            logger.info("podId=============="+podId)
            logger.info("podId2=============="+podId2)
            //2、出来签收托盘信息表
            var gkMap = common.hashMap();//反馈结果map
               gkMap.put("srm_num",row.palletNO);//上游单据号
               gkMap.put("out_no",row.outNo);//出库单号
               gkMap.put("pallet_no",row.palletNO);//上游单据号
               gkMap.put("so",common.isNullOrEmptyNew(row.so)==true?"":row.so);;//SO
               gkMap.put("so_line",common.isNullOrEmptyNew(row.so_line)==true?"":row.so_line);//SO行号
               gkMap.put("shipper_no",common.isNullOrEmptyNew(row.shipperNo)==true?"":row.shipperNo);//发货方
              
               gkMap.put("source_location_name",sourceName);//提货地名称
               gkMap.put("source_location_detail",common.isNullOrEmptyNew(row.sourceLocationDetail)==true?"":row.sourceLocationDetail);//提货地详细地址
               gkMap.put("recipient_no",common.isNullOrEmptyNew(row.recipientNo)==true?"":row.recipientNo);//收货方
               gkMap.put("dest_location_name",destName);//送货地名称
               gkMap.put("dest_location_detail",common.isNullOrEmptyNew(row.destLocationDetail)==true?"":row.destLocationDetail);//送货地详细地址
               gkMap.put("package_type",common.isNullOrEmptyNew(row.packageType)==true?"":row.packageType);//包装类型
               gkMap.put("total_weight",row.totalWeight);//毛重
               gkMap.put("volume_per_pallet",row.volumePerPallet);//体积
               gkMap.put("length",row.length);//长
               gkMap.put("width",row.width);//宽
               gkMap.put("height",row.height);//高
               gkMap.put("data_source","WMS");//数据来源
               gkMap.put("execute_bu",head.executeBu==null?"TBU":head.executeBu); //BU
               gkMap.put("shipment_no",head.shipmentNo); //运单号
               gkMap.put("project",row.project); //项目号
               gkMap.put("shipment_id",shipmentData.size()==0?"":shipmentData.get(0).id); //运单id
               gkMap.put("project",head.project); //项目号
               gkMap.put("lw_pod_id",podId); //回单主表ID
            var loadingId;
            var loadingId2;
            var data = $.queryService.select("tm_loading_result").eq("pallet_no",row.palletNO).eq("lw_pod_id",podId).findAll("id");
             if(data.size()==0){
                logger.info("===插入明细的gkmap为"+common.toJson(gkMap))
                if(!common.isNullOrEmpty(podId2)){
                    var data2 = $.queryService.select("tm_loading_result").eq("pallet_no",row.palletNO).eq("lw_pod_id",podId2).findAll("id");
                    if(data2.size()==0){
                        var insert_map=common.hashMap()
                        insert_map.putAll(gkMap)
                        insert_map.put("lw_pod_id",podId2)
                        logger.info("===插入拖车段明细的insert_map为"+common.toJson(insert_map))
                        $.queryService.insert("tm_loading_result",insert_map);
                        loadingId2=insert_map.id
                    }
                }
                $.queryService.insert("tm_loading_result",gkMap);
                loadingId= gkMap.id;//获取id

             }else{
               loadingId= data.get(0).id;
               $.queryService.createUpdate("tm_loading_result").set(gkMap).eq("pallet_no", row.palletNO).eq("lw_pod_id",podId).update();
               if(!common.isNullOrEmpty(podId2)){
                   var data2 = $.queryService.select("tm_loading_result").eq("pallet_no",row.palletNO).eq("lw_pod_id",podId2).findAll("id");
                   loadingId2= data2.get(0).id;
                   var update_map=common.hashMap()
                   update_map.putAll(gkMap)
                   update_map.put("lw_pod_id",podId2)
                   $.queryService.createUpdate("tm_loading_result").set(update_map).eq("pallet_no", row.palletNO).eq("lw_pod_id",podId2).update();
               }
             }
             logger.info("loadingId=============="+loadingId)
             logger.info("loadingId2=============="+loadingId2)
             //3、=========新建明细数据物料表===========
             var lineMap = common.hashMap();
                 lineMap.put("loading_result_id",loadingId);//头表id
                 lineMap.put("line_id",row.lineId);//物料行号
                 lineMap.put("product_code",row.productCode);//料号
                 lineMap.put("product_name",row.productName);//货物品名
                 lineMap.put("item_goods",row.itemGoods);//零件号
                 lineMap.put("packing_specification",common.isNullOrEmptyNew(row.packingSpecification)==true?"":row.packingSpecification);//包装规格
                 lineMap.put("weight_per",row.weightPer);//单支重量
                 lineMap.put("qty",row.qty);//出库数量
                 lineMap.put("net_weight",row.netWeight);//净重
                 lineMap.put("gross_weight",row.grossWeight);//毛重
                 lineMap.put("execute_bu",head.executeBu==null?"TBU":head.executeBu); //BU
                 lineMap.put("data_source","WMS");//数据来源
                 lineMap.put("lw_pod_id",podId); //回单主表ID
                 pod_count+=row.qty;
             //====查询参与者联系人数据是否存在，根据手机号+客户参与者查询===
             var dataM = $.queryService.select("tm_loading_result_line").eq("line_id",row.lineId).eq("loading_result_id",loadingId).count();
            if(row.syncIdentifier=="I" && dataM > 0){
               throw "新增状态下，["+row.srmNum+"]托盘对应的物料行号已存在["+row.lineId+"]";
            }
            if(row.syncIdentifier=="U" && dataM == 0){
               throw "更新状态下，["+row.srmNum+"]托盘对应的物料行号不存在["+row.lineId+"]";
            }
             if(dataM==0){
                 if(!common.isNullOrEmpty(loadingId2)){
                     var dataM2 = $.queryService.select("tm_loading_result_line").eq("line_id",row.lineId).eq("loading_result_id",loadingId2).count();
                     if(dataM2==0){
                         var insert_map=common.hashMap()
                         insert_map.putAll(lineMap)
                         lineMap.put("lw_pod_id",podId2); //回单主表ID
                         lineMap.put("loading_result_id",loadingId2);
                         $.queryService.insert("tm_loading_result_line",insert_map);
                     }
                 }
                $.queryService.insert("tm_loading_result_line",lineMap);

             }else{
                 if(!common.isNullOrEmpty(loadingId2)){
                     var update_map=common.hashMap()
                     update_map.putAll(lineMap)
                     update_map.put("loading_result_id",loadingId2)
                     $.queryService.createUpdate("tm_loading_result_line").set(update_map).eq("line_id", row.lineId).eq("loading_result_id",loadingId2).update();
                 }
                $.queryService.createUpdate("tm_loading_result_line").set(lineMap).eq("line_id", row.lineId).eq("loading_result_id",loadingId).update();

             }   
         
            //===根据出库单分组求和====
            var  wmwhOutNo = row.outNo;
            if (!result[wmwhOutNo]) {
                result[wmwhOutNo] = {pod_count: 0};
            }
            // 累加体积和重量、塑料包材含量  
            result[wmwhOutNo].pod_count +=row.qty;;
         })
         //获取总签收数量
         for (var key in result) {
               $.queryService.createUpdate("tm_lw_pod").set("pod_count",result[key].pod_count).eq("pod_no", key).update(); 
         }
         //自动订阅
         var task = $.newTaskContext('tm_tbu_order_base_subscribe_task')
         var args2=[]
         args2[0]=head.shipmentNo
         $.task(task, args2)
      })
   });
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
            httpResponse.addHeader('Content-Type', 'application/json');  
            httpResponse.writer.println(common.toJson(respData));
        }
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","loading_results"," WMS装车结果反馈TMS接口",jsonText,respData,"WMS")
    }
}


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

//异步执行wms出库接口的数据,运单对应的基础订单进行订阅
tasks.tm_tbu_order_base_subscribe_task = function ($, taskContext, args) {
    var shipment_no=args[0]
    logger.info("---tm_tbu_order_base_subscribe_task异步任务开始-")
    logger.info("---tm_tbu_order_base_subscribe_task异步任务shipment_no"+shipment_no)
    var ob_list= $.queryService.select("tm_shipment").eq("shipment_no",shipment_no).llike("order_type","国际").findAll("order_base_no");
    if(ob_list.size()>0){
        var ob_no_list=common.arrayList()
        ob_list.forEach(function (ob){
            ob_no_list.add(ob.order_base_no)
        })
        var obs=$.queryService.select("tm_tbu_oversea_order_base_query").isNull("query_id").in("order_base_no",ob_no_list).findAll();
        logger.info("====对应的基础订单为"+common.toJson(obs))
        if(obs.size()>0){
            //调用订阅方法
            common.tmElaneOceanSubscribeCommon($,obs)
        }
    }
}