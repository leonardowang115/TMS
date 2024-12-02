function logmsg(msg){
    common.getLogger("********bpm_interface.js********").info(msg);
}
/**
 *bpm发货通知同步
 * *
 * */
actions.bpm_shipping_advice_interface = function($, namespace, request, response){
    // 解析请求体中的物料数据
    var jsonData = request.body.selectedRows[0].body;
    var rows = JSON.parse(jsonData);
    var message;
    var code;

    logmsg("-----------rows---------"+ common.toJson(rows))
    logmsg("-----------rows---------"+ common.toJson(rows.operatorType))
    try{
        var bpm_shipping_advice_map = create_bpm_shipping_advice_head($, item);
        logmsg("=========头数据=========" + bpm_shipping_advice_map);
        var bpm_shipping_advice_line_list=create_bpm_shipping_advice_lines($,lines)
        logmsg("=========明细数据=========" + common.toJson(bpm_shipping_advice_line_list));
            // 根据操作类型进行新增或修改操作
        if (rows.SyncIdentifier=='I')
            $.queryService.batchInsert("tm_bpm_shipping_advice", bpm_shipping_advice_map);
            $.queryService.batchInsert("tm_bpm_shipping_advice_line", bpm_shipping_advice_line_list);

            response.code = code;
            response.message = message;

    }catch (e) {
        // 异常处理
        response.code ="400";
        response.message = message;
    }


    // 插入接口日志
    common.insertInterfaceLogCommon ($,"tm_mdm_interface_log","material_distribution","MDM物料下发",jsonData,response,"MDM")

}
function create_bpm_shipping_advice_head($,item) {
        // 创建物料映射对象
        var bpm_shipping_advice_map  = common.hashMap();

        // 填充物料数据
        bpm_shipping_advice_map.put('syncIdentifier',item.syncIdentifier);//同步标识
        bpm_shipping_advice_map.put('data_source',"BPM");//数据来源
        bpm_shipping_advice_map.put('bpm_id',item.bpmId);//BPM ID
        bpm_shipping_advice_map.put('bu',item.BU);//BU
        bpm_shipping_advice_map.put('order_type',item.orderType);//订单类型
        bpm_shipping_advice_map.put('business_type',"businessType");//业务类型
        bpm_shipping_advice_map.put('channel',"channel");//销售类型
        bpm_shipping_advice_map.put('sales_area',item.salesArea);//销售区域
        bpm_shipping_advice_map.put('applicant',item.applicant);//申请人
        bpm_shipping_advice_map.put('rr_quarter',item.rrQuarter);//销售季度
        bpm_shipping_advice_map.put('work_group',item.logWorkGroup);//物流工作组
        bpm_shipping_advice_map.put('remark',item.remark);//备注
        bpm_shipping_advice_map.put('attribute1',item.attribute1);//
        bpm_shipping_advice_map.put('attribute2',item.attribute2);
        bpm_shipping_advice_map.put('attribute3',item.attribute3);
    return bpm_shipping_advice_map
}

function create_bpm_shipping_advice_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("line_syncIdentifier",line.lineSyncIdentifier)//同步标识
        map.put("product",line.product)//料号
        map.put("product_name ",line.productName)//货物名称
        map.put("description",line.description)//货物描述
        map.put("power",line.power)//功率
        map.put("lot_no",line.lotNo)//柜号
        map.put("qty",line.qty)//数量
        map.put("pallets",line.pallets)//托盘数
        map.put("qty_per_pallet",line.qtyPerPallet)//单托片数（玻璃等）
        map.put("ctr",line.ctr)//ctr
        map.put("vehicle_transfer_volume",line.vehicleTransferVolume)//整车调拨量（玻璃参考）
        map.put("length",line.length)//长度
        map.put("width",line.width)//宽度
        map.put("height",line.height)//高度
        map.put("volume",line.volume)//体积
        map.put("gross_weight",line.sw)//毛重
        map.put("delivery_time",line.deliveryTime)//货好时间
        map.put("cost_center",line.costCenter)//成本中心
        map.put("ac_set",line.acSet)//账套
        map.put("budget_number",line.budgetNumber)//预算号
        map.put("transport_mode",line.transportMode)//运输方式
        map.put("inco_term",line.incoTerm)//贸易条款
        map.put("terminal_customer",line.terminalCustomer)//终端客户
        map.put("customer_pi_umber",line.customerPiNumber)//PI号
        map.put("out_so",line.outSo)//外部SO
        map.put("out_so_line_no",line.outSoLineNo)//外部SO行
        map.put("so",line.so)//内部SO
        map.put("so_line_no",line.soLineNo)//内部SO行
        map.put("sales_path",line.salesPath)//交易路径
        map.put("source_location_name",line.sourceLocationName)//提货地名称
        map.put("source_location_postal_code",line.sourceLocationPostalCode)//提货地邮编
        map.put("source_location_province",line.sourceLocationProvince)//提货地省
        map.put("source_location_city",line.sourceLocationCity)//提货地市
        map.put("source_location_district",line.sourceLocationDistrict)//提货地区/县
        map.put("source_location_detail",line.sourceLocationDetail)//提货地详细地址
        map.put("source_location_contact",line.sourceLocationContact)//提货联系人姓名
        map.put("source_location_contact_phone",line.sourceLocationContactPhone)//提货联系人电话
        map.put("port_of_dest_location_name",line.portOfDestLocationName)//目的港
        map.put("dest_location_name",line.destLocationName)//送货地名称
        map.put("dest_location_postal_code",line.destLocationPostalCode)//送货地邮编
        map.put("dest_location_province",line.destLocationProvince)//送货地省
        map.put("dest_location_city",line.destLocationCity)//送货地市
        map.put("dest_location_district",line.destLocationDistrict)//送货地区/县
        map.put("dest_location_detail",line.destLocationDetail)//详细地址
        map.put("dest_location_contact",line.destLocationContact)//送货联系人姓名
        map.put("dest_location_contact_phone",line.destLocationContactPhone)//送货联系人电话
        map.put("required_delivery_date",line.requiredDeliveryDate)//要求交货日期
        map.put("package",line.package)//大小包装
        map.put("cargo_value",line.usd)//货值
        map.put("is_free",line.isFree)//是否免费
        map.put("is_breakable",line.isBreakable)//是否易碎
        map.put("is_tackable",line.isStackable)//是否可堆叠
        map.put("is_carpooling",line.isCarpooling)//是否可拼车
        map.put("is_highspeed",line.isHighspeed)//是否全程高速
        map.put("pcs_source",line.pcsSource)//片源
        map.put("color",line.color)//COLOR
        map.put("max_model",line.maxModel)//最大车型
        map.put("packing_requirement",line.packingRequirement)//包装要求
        map.put("other_requirements",line.otherRequirements)//其他要求
        list.add(map)
    })
    return list
}