function logmsg(msg) {
    common.getLogger("**********bpm_shipping_advice_event.js**********").info(msg);
}
//scp发货通知导入之前
eventHandlers.tm_bpm_shipping_advice_query_insert_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********bpm_shipping_advice_event********")
    var lines=data.line.rows
    var header=data.header
    //汇总总片数、总功率
    var ctr=0
    var total_power=0
    var total_weight=0
    var total_pallets=0
    var total_number=0
    var total_volume=0
    for (var i = 0; i < lines.length; i++) {
        var line=lines[i]
        // 明细必填校验
        bpmShippingAdviceLineCheck($,lines);
        line.unreleased_qty=line.qty
        line.released_qty=0

        //累加片数和功率
        total_power = total_power +  (scpStrIsNullOrEmpty(line.qty)? 0 : line.qty);
        total_weight = total_weight + (scpStrIsNullOrEmpty(line.gross_weight)? 0 : line.gross_weight);
        total_pallets = total_pallets + (scpStrIsNullOrEmpty(line.pallets)? 0 : line.pallets);
        total_number = total_number + (scpStrIsNullOrEmpty(line.qty)? 0 : line.qty);
        total_volume = total_volume + (scpStrIsNullOrEmpty(line.volume)? 0 : line.volume);
        ctr = ctr + (scpStrIsNullOrEmpty(line.ctr)? 0 : line.ctr);
    }

    // 头必填校验字段
    bpmShippingAdviceCheck($,header);
    header.total_power = total_power;
    header.total_weight = total_weight;
    header.total_pallets = total_pallets;
    header.total_volume = total_volume;
    header.total_number = total_number;
    header.ctr = ctr;

}
function bpmShippingAdviceCheck($,header) {
    if (common.bpmStrIsNullOrEmpty(header.execute_bu)){
        throw 'BU不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(header.order_type)){
        throw '订单类型不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(header.order_type)){
        throw '业务类型不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(header.applicant)){
        throw '申请人不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(header.log_work_group)){
        throw '物流工作组不能为空;'
    }
}
function bpmShippingAdviceLineCheck($,lines) {
    if (common.bpmStrIsNullOrEmpty(lines.execute_bu)){
        throw '货物名称不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.order_type)){
        throw '货物描述不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.order_type)){
        throw '长度不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.applicant)){
        throw '宽度不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.log_work_group)){
        throw '高度不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.execute_bu)){
        throw '货好时间不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.order_type)){
        throw '账套不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.order_type)){
        throw '运输方式不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.applicant)){
        throw '提货地详细地址不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.log_work_group)){
        throw '提货联系人姓名不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.order_type)){
        throw '提货联系人电话不能为空;'
    }
    if (common.bpmStrIsNullOrEmpty(lines.applicant)){
        throw '要求交货日期不能为空;'
    }
}
// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
    if (typeof(obj) == "undefined") {
        return true
    }
    else if (obj == null) {
        return true
    }
    else {
        if (obj instanceof String && obj.trim().length() == 0) {
            return true
        }
        else {
            return false
        }
    }
}
function bpmStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}