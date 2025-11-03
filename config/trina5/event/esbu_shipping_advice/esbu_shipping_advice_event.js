function logmsg(msg) {
    common.getLogger("**********esbu_shipping_advice_event.js**********").info(msg);
}
//esbu发货通知导入之前
eventHandlers.tm_esbu_shipping_advice_query_insert_before = function ($, event) {
    var data = event.data.data;
    var lines=data.line.rows

    logmsg("---------lines------:"+lines)
    if(lines.length<=0){
        throw '明细数据不能为空;'
    }
    var header=data.header
    if (common.isNullOrEmpty(header.project_code)){
        throw '项目号不能为空;'
    }
    if (common.isNullOrEmpty(header.project_name)){
        throw '项目名称不能为空;'
    }if (common.isNullOrEmpty(header.customer)){
        throw '客户简称不能为空;'
    }
    if (common.isNullOrEmpty(header.business_type)){
        throw '业务类型不能为空;'
    }
    if (common.isNullOrEmpty(header.order_type)){
        throw '订单类型不能为空;'
    }
    if (common.isNullOrEmpty(header.early_pickup_date)){
        throw '预计提货日期不能为空;'
    }
    var company_list=$.queryService.select("md_clearing_company_query").eq("code",header.new_ac_set).findAll()
    if (company_list.length<=0){
        throw '填写的账套['+header.new_ac_set+"]不正确,请检查"
    }
    //汇总总片数、总功率
    var total_qty=0
    var check_map=common.hashMap()
    for (var i = 0; i < lines.length; i++) {
        var line=lines[i]
        //明细校验
        if (common.isNullOrEmpty(lines[i].product_name)){
            throw '货物名称不能为空;'
        }
        if (common.isNullOrEmpty(lines[i].qty)){
            throw '件数不能为空;'
        }
        if (common.isNullOrEmpty(lines[i].source_location_name)){
            throw '发货地名称不能为空;'
        }else{
            var check_list = common.arrayList();
            if (!check_map[lines[i].source_location_name]) {
                //没有此类数据
                check_map[lines[i].source_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[i].source_location_name).findAll();
            }
            check_list = check_map[lines[i].source_location_name];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == lines[i].source_location_name) {
                    lines[i].source_location_id=check_list[n].id
                    lines[i].source_location_name=check_list[n].name
                    lines[i].source_location_description=check_list[n].description
                    lines[i].source_location_contact=check_list[n].contact__name
                    lines[i].source_location_phone=check_list[n].contact__phone
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '系统中不存在的发货地:'+lines[i].source_location_name
            }
        }
        if (common.isNullOrEmpty(lines[i].dest_location_name)){
            throw '收货地名称不能为空;'
        }else{
            var check_list = common.arrayList();
            if (!check_map[lines[i].dest_location_name]) {
                //没有此类数据
                check_map[lines[i].dest_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[i].dest_location_name).findAll();
            }
            check_list = check_map[lines[i].dest_location_name];
            var check_flag = true;
            for (var n = 0; n < check_list.length; n++) {
                if (check_list[n].name == lines[i].dest_location_name) {
                    lines[i].dest_location_id=check_list[n].id
                    lines[i].dest_location_name=check_list[n].name
                    lines[i].dest_location_description=check_list[n].description
                    lines[i].dest_location_contact=check_list[n].contact__name
                    lines[i].dest_location_phone=check_list[n].contact__phone
                    check_flag = false;
                    break;
                }
            }
            if (check_flag) {
                throw '系统中不存在的收货地:'+lines[i].dest_location_name
            }
        }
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
