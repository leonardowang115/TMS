/**
* 入园计划--入园计划发送YMS-输出前执行
* 描述: TMS->YMS; TMS发送运单车辆信息给YMS进行预约
* @param $ shipments-运单(多个); type 类型(新增ADD; 修改UPD; UPD保持; CNC取消)
* @auth hss 20241126
*/
common.admission_plan_to_yms = function ($, shipments, type) {
   //获取系统参数管理中的ymsid
   //var ymsId = $.queryService.select("md_base_data").eq("query_type", "YMS_PARK_ID").find();
   var ymsId = $.getStringPreference('ymsParkId', '');
     //循环获取数据
     shipments.forEach(function(row){
        var shipmentMap = common.hashMap();  
        var billList = common.arrayList();
        var goodList = common.arrayList();
        var planArriveTime="";
            shipmentMap.put("syncType",type);//同步类型-新增ADD; 修改UPD; UPD保持; CNC取消; 
            shipmentMap.put("parkID",ymsId);//园区ID 
            shipmentMap.put("bizIdentificationNo",row.shipment_no);//业务识别号
            shipmentMap.put("plateNo",row.truck_no);//车牌号 
            shipmentMap.put("queueBizType","PKP");//排队业务类型: PKP-提货; DLV-送货
            shipmentMap.put("queueType","BOK");
            shipmentMap.put("queueState","CFM");
            if(row.local_etd!=null){
                planArriveTime =common.formatDateTime(row.local_etd, "yyyy-MM-dd HH:mm:ss");
            }
            shipmentMap.put("planArriveTime",planArriveTime);//计划到达时间-提货时间
            shipmentMap.put("bookableResourceCodeQueuePlan","");//预约排队资源代码
            shipmentMap.put("bookableResourceCodeServePlan","");//预约资源代码
            shipmentMap.put("ddSourceSys","TMS");//来源系统
            shipmentMap.put("customerOpEntityID",row.customer_id);//客户货主ID
            shipmentMap.put("customerOpEntityCode","");//客户货主代码
            shipmentMap.put("customerOpEntityName",row.customer_name);//客户货主名称
            shipmentMap.put("queuerName",row.driver_name);//司机姓名
            shipmentMap.put("queuerMobileNo",row.driver_tel);//司机手机号
            shipmentMap.put("queuerIdentificationCode","");//司机证件号-必填
            shipmentMap.put("vehicleType","");//车辆类型
            shipmentMap.put("carrierOpEntityID",row.carrier_id);//承运商ID
            shipmentMap.put("carrierOpEntityCode","");//承运商Code
            shipmentMap.put("carrierOpEntityName",row.carrier);//承运商Name
            shipmentMap.put("trailerPlateNo","");//挂车牌号
            shipmentMap.put("queuer2Name","");//副司机姓名
            shipmentMap.put("queuer2IdentificationCode","");//副司机证件号
            //====明细1========
            var billMap = common.hashMap();
                billMap.put("queuerReferBillType","");//参考单类型
                billMap.put("referBillNo","");//参考单号
                billMap.put("referBillContent","");//参考单内容
                billMap.put("note","");//备注
                billList.add(billMap);
            shipmentMap.put("queuerReferBills",billList);//参考单信息

            //====明细2========    
            //根据运单信息查询运单明细
            var lineDate = $.queryService.select("tm_shipment_line").eq("shipment_id", row.id).findAll();
            lineDate.forEach(function(line){
               var lineMap = common.hashMap();  
                   lineMap.put("syncType",type);//同步类型
                   lineMap.put("goodsCode",line.product_code);//货物编码
                   lineMap.put("goodsName",line.product_name);//货物名称
                   lineMap.put("productName","");//产品名称
                   lineMap.put("goodsCharacter","");//货物性状
                   lineMap.put("goodsDesc","");//货物描述
                   lineMap.put("packQty",line.qty);//(计划)包装数量
                   lineMap.put("packUnit","");//包装单位
                   lineMap.put("itemNo",line.out_so_line_no);//项号-必填-外部so号
                   lineMap.put("upstreamBizIdentificationNo",line.id);//上游业务识别号-必填-id
                   lineMap.put("weight",line.weight);//重量
                   lineMap.put("weightUnitCode","");//重量单位代码
                   lineMap.put("weightUnit","");//重量单位名称
                   lineMap.put("planVolume",line.volumn);//体积
                   lineMap.put("volumeUnitCode","");//体积单位代码
                   lineMap.put("volumeUnit","");//体积单位名称
                   goodList.add(lineMap);
            });
            shipmentMap.put("queuerVehicleGoodsList",goodList);//参考单信息-明细2
            logger.info("==="+common.toJson(shipmentMap))
         //返回json
         var result = $.getSpringBean("AdapterProtocolService").output("", "admission_plan_interface",shipmentMap);
         logger.info("result==="+result);
     });  

}

/**
* 入园计划--入园计划发送YMS-输出后执行
* 描述: 获取返回结果
* @param $ datas-输出参数
* @auth hss 20241126
*/
common.admission_plan_after = function ($, result, data) {
   var logger = common.getLogger("admission_plan_after:");
   logger.info("result======="+result+"==data:"+data);
     //调用过公共日志接口方法
     common.insertInterfaceLogCommon ($,"tm_interface_log","admission_plan_to_yms","入园计划输出接口",common.toJson(data),result,"YMS")
}


/**
 * 测试入园接口
 */
actions.admission_plan_test = function($, namespace, request, response){
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;
    logger.info("rows======="+rows.size());
    //===循环处理提交记录====
     common.admission_plan_to_yms ($, rows, "CNC");
}  