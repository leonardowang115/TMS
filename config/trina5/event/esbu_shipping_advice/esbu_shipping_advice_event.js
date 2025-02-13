function logmsg(msg) {
    common.getLogger("**********esbu_shipping_advice_event.js**********").info(msg);
}
//esbu发货通知导入之前
eventHandlers.tm_esbu_shipping_advice_query_insert_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********esbu_shipping_advice_event********")
    var lines=data.line.rows

    logmsg("---------lines------:"+lines)
    if(lines.length<=0){
        throw '明细数据不能为空;'
    }
    var header=data.header
    //汇总总片数、总功率
    var total_qty=0

    for (var i = 0; i < lines.length; i++) {
        var line=lines[i]
        // 明细必填校验
        line.unreleased_qty=line.qty
        line.released_qty=0
        //累加片数和功率
        total_qty = total_qty +  (esbuStrIsNullOrEmpty(line.qty)? 0 : line.qty);
    }
    logmsg("---------header------:"+header)
    header.total_qty=total_qty

}
function esbuStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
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
