function logmsg(msg){
    common.getLogger("********scpl_interface.js********").info(msg);
}
/**
 *scpl发货通知同步
 * 料件发货通知
 * *
 * */
actions.scpl_shipping_advice_interface = function($, namespace, request, response){
    var jsonData = request.body.selectedRows[0].body;
    logmsg("-----------jsonData---------"+ jsonData)
    var datas = JSON.parse(jsonData);
    var item = datas;
    // var lines = datas.data.detailInfo;
    var message;
    var code;
    try{
        var shipping_advice_no=datas.id;

        logmsg("----------shipping_advice_no---------"+ shipping_advice_no);
        // 校验参数
         common.check_scpl_shipping_advice_params($,item)
        var scpl_shipping_advice_map = create_scpl_shipping_advice_head($, item);
        logmsg("=========头数据=========" + scpl_shipping_advice_map);
        // 根据操作类型进行新增或修或删除改操作
        logmsg("===syncIdentifier===" +item.syncIdentifier)
        if (item.syncIdentifier=='I') {
            var bpm_shipping_advice_list = $.queryService.select("tm_scpl_shipping_advice").eq("shipping_advice_no", item.id).findAll()
            if (bpm_shipping_advice_list.length >0) {
                throw '发货通知号为'+ shipping_advice_no +'数据已存在';
                code = "400";
            }
            logmsg("===新增数据===")

            $.queryService.insert("tm_scpl_shipping_advice", scpl_shipping_advice_map);
            code = "200";
            message = "新增成功";
        }
        if (item.syncIdentifier=='U') {
            logmsg("===修改数据===")
            $.queryService.createUpdate("tm_scpl_shipping_advice")
                .eq("shipping_advice_no",item.id)
                .set("pr_quantity",item.prQuantity)
                .set("unit",item.unit)
                .set("vendor_id",item.vendorId)
                .update();// 更新数据

            code = "200";
            message = "修改成功";
        }
        if (item.syncIdentifier=='D') {
            logmsg("===删除数据===")
            $.queryService.delete("tm_scpl_shipping_advice").eq("shipping_advice_no", item.id).execute();
            code = "200";
            message = "删除成功";
        }


        response.code = code;
        response.message = message;

    }catch (e) {
        // 异常处理
        response.code ="400";
        response.message = e;
    }


    // 插入接口日志
    // common.insertInterfaceLogCommon ($,"tm_scp_interface_log","bpm_shipping_advice","scp发货通知同步",jsonData,response,"BPM")

}
//创建scpl发货通知头map
function create_scpl_shipping_advice_head($,item) {
    // 创建物料映射对象
    var scpl_shipping_advice_map  = common.hashMap();
    // 填充物料数据
    scpl_shipping_advice_map.put('syncIdentifier',item.syncIdentifier);//同步标识
    scpl_shipping_advice_map.put('data_source',"scpl");//数据来源
    scpl_shipping_advice_map.put('execute_bu',"cmbu");//bu
    scpl_shipping_advice_map.put('shipping_advice_no',item.id);//scpl ID
    scpl_shipping_advice_map.put('order_type',item.orderType);//订单类型
    scpl_shipping_advice_map.put('business_type',item.businessType);//业务类型
    scpl_shipping_advice_map.put('base_place',item.basePlace);//其他
    scpl_shipping_advice_map.put('accessory_type',item.accessoryType);//辅材类型
    scpl_shipping_advice_map.put('accessory_no',item.accessoryNo);//辅材料号
    scpl_shipping_advice_map.put('pr_quantity',item.prQuantity);//需求数量
    scpl_shipping_advice_map.put('unit',item.unit);//单位
    scpl_shipping_advice_map.put('vendor_id',item.vendorId);//供应商ID
    scpl_shipping_advice_map.put('pick_up_way',item.pickUpWay);//到料方式
    scpl_shipping_advice_map.put('shipping_type',item.shippingType);//运输方式
    scpl_shipping_advice_map.put('purchase_quantity',item.purchaseQuantity);//整柜数
    scpl_shipping_advice_map.put('batch_no',item.batchNo);//批次时间
    scpl_shipping_advice_map.put('plan_pick_up_date',item.planPickUpDate);//要求提货日期
    scpl_shipping_advice_map.put('shipping_date',item.shippingDate);//要求开船时间
    scpl_shipping_advice_map.put('arrival_date',item.arrivalDate);//要求到港时间
    scpl_shipping_advice_map.put('demand_date',item.demandDate);//要求到厂日期
    scpl_shipping_advice_map.put('pickup_address',item.pickupAddress);//提货地址
    scpl_shipping_advice_map.put('sales_path',item.salesPath);//销售路径
    scpl_shipping_advice_map.put('pr1',item.pr1);//pr1
    scpl_shipping_advice_map.put('po1',item.po1);//po1
    scpl_shipping_advice_map.put('contractPo1',item.contractPo1);//合同号1
    scpl_shipping_advice_map.put('so1',item.so1);//so1
    scpl_shipping_advice_map.put('pr2',item.pr2);//pr2
    scpl_shipping_advice_map.put('po2',item.po2);//po2
    scpl_shipping_advice_map.put('contractPo2',item.contractPo2);//合同号2
    scpl_shipping_advice_map.put('so2',item.so2);//so2
    scpl_shipping_advice_map.put('remark',item.remark);//备注
    scpl_shipping_advice_map.put('srm_reply_date',item.tmsPickUpDate);//TMS回复提货日期
    scpl_shipping_advice_map.put('tms_pick_up_date',item.tmsSailSchedule);//TMS回复船期
    scpl_shipping_advice_map.put('ms_sail_schedule',item.tmsArrivalDate);//TMS回复到达日期
    scpl_shipping_advice_map.put('tms_arrival_date',item.tmsReplyQuantity);//TMS回复数量
    if(!common.isNullOrEmpty(item.logWorkGroup)){
        var work_group_list=$.queryService.select("md_org_workinggroupsub_query").eq("bu__code","CMBU").eq("code",item.logWorkGroup).findAll();
        if(work_group_list.length<=0){
            throw '物流工作组不存在'
        }else{
            scpl_shipping_advice_map.put('log_work_group',item.logWorkGroup);//物流工作组

        }

    }else{
        scpl_shipping_advice_map.put('log_work_group',"原材料");//
    }

    return scpl_shipping_advice_map
}
common.check_scpl_shipping_advice_params=function($,item){
    if (common.isNullOrEmpty(item.syncIdentifier)){
        throw '同步标识不能为空;'
    }
    if (common.isNullOrEmpty(item.id)){
        throw '唯一标识不能为空;'
    }
    if (common.isNullOrEmpty(item.orderType)){
        throw '订单类型不能为空;'
    }if (common.isNullOrEmpty(item.accessoryNo)){
        throw '辅材料号不能为空;'
    }
    if (common.isNullOrEmpty(item.prQuantity)){
        throw '需求数量不能为空;'
    }
    if (common.isNullOrEmpty(item.shippingType)){
        throw '运输方式不能为空;'
    }
    if (common.isNullOrEmpty(item.batchNo)){
        throw '批次不能为空;'
    }
    if (common.isNullOrEmpty(item.planPickUpDate)){
        throw '要求提货时间不能为空;'
    }
    if (common.isNullOrEmpty(item.shippingDate)){
        throw '要求开船时间不能为空;'
    }
    if (common.isNullOrEmpty(item.arrivalDate)){
        throw '要求到港时间不能为空;'
    }
    if (common.isNullOrEmpty(item.demandDate)){
        throw '要求到厂日期不能为空;'
    }if (common.isNullOrEmpty(item.salesPath)){
        throw '销售路径不能为空;'
    }

}
