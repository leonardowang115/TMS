function logmsg(msg) {
    common.getLogger("**********scp_shipping_advice_event.js**********").info(msg);
}
//scp发货通知导入之前
eventHandlers.tm_scp_shipping_advice_query_insert_before = function ($, event) {
    var data = event.data.data;
    var logger=common.getLogger("********scp_shipping_advice_event********")
    var lines=data.line.rows
    var header=data.header
    //汇总总片数、总功率
    var total_qty = 0;
    var total_power = 0;
    var free_qty = 0;
    var _row_nums = null;
    var bu_map = common.hashMap(); //账套BU对账map
    //lot是否后置更新为是标志
    var is_lot_post_flag=false
    // 23-02-08 lwl 增加基础订单行号不重复校验
    // 1、声明校验map，key值为行号，value为1
    // 2、遍历基础订单明细，检查map里是否有key值为当前行号，无则put，有则报错
    //如果发货通知单号没填则默认生成
    if (scpStrIsNullOrEmpty(header.shipping_advice_refer_id)) {
        header.shipping_advice_refer_id=$.businessNumberService.generateByCode("shipping_advice_refer_id");
    }
    var check_line_no_map = common.hashMap()

    for (var i = 0; i < lines.length; i++) {
        var line=lines[i]
        //发货通知行号也使用默认生成
        line.shipping_advice_line_no=header.shipping_advice_refer_id + '-' + common.PrefixInteger((i+1),5);
        line.shipping_advice_refer_id=header.shipping_advice_refer_id
        if (check_line_no_map[line.shipping_advice_line_no] == 1){
            var throw_map = common.hashMap();
            if (common.isNullOrEmpty(line._row_num)) {
                throw_map.put("_row_num",null);
            }else {
                throw_map.put("_row_num",line._row_num + 1);
            }
            throwMapLine(throw_map,"行号重复")
        }else {
            check_line_no_map.put(line.shipping_advice_line_no,1);
        }
        // 2023-01-17 gaoyang 导入前记录明细行数
        if (!common.isNullOrEmpty(line._row_num)) {
            if (_row_nums == null) {
                _row_nums = (line._row_num + 1);
            }else {
                _row_nums = _row_nums + '/' + (line._row_num + 1);
            }
        }
        // 明细字段转为大写
        shippingAdviceLineUpper(line);
        // 明细必填校验
        shippingAdviceLineCheckRequired($,header,line);

        line.unreleased_qty=line.qty
        line.released_qty=0

        //累加片数和功率
        total_qty = total_qty + line.qty;
        total_power = total_power + line.qty*(scpStrIsNullOrEmpty(line.power) ? 0 : line.power);
        free_qty = free_qty + (scpStrIsNullOrEmpty(line.free_qty)? 0 : line.free_qty);
        //如果存在明细的lot号为空，则lot是否后置更新为是
        if (common.isNullOrEmpty(line.lot_no)){
            is_lot_post_flag=true
        }

    }
    //如果存在明细的lot号为空，则lot是否后置更新为是
    if (is_lot_post_flag){
        header.is_lot_post='1'
    }
    // 汇总总功率和总片数
    header.qty = total_qty;
    header.free_qty = free_qty;
    header.ctr =lines.length>0? lines[0].ctr:0;

    if (!scpStrIsNullOrEmpty(total_power)) {
        header.power = total_power;
        header.total_mw = total_power/1000000;
    }else {
        header.power = 0;
        header.total_mw = 0;
    }
    // 头字段转为大写
    shippingAdviceUpper(header)
    // 校验字段
    checkShippingAdviceField($,header,lines,_row_nums);

}
function throwMapLine(throw_map,msg) {
    throw_map.put("msg",msg);
    if (!common.isNullOrEmpty(throw_map._row_num)) {
        throw throw_map;
    }else {
        throw msg
    }
}
// 发货通知明细字段转为大写
function shippingAdviceLineUpper(line) {
    // line.port_of_dest_location_name=line.port_of_dest_location_name==null?null:line.port_of_dest_location_name.toString().toUpperCase(); //目的港
    line.inco_term=line.inco_term==null?null:line.inco_term.toString().toUpperCase();  //贸易条款
    line.product_code=line.product_code==null?null:line.product_code.toString().toUpperCase(); //产品
    line.max_model=line.max_model==null?null:line.max_model.toString().toUpperCase();  //最大车型
    line.ac_set=line.ac_set==null?null:line.ac_set.toString().toUpperCase();  //账套
}
// 检查发货通知明细必填
function shippingAdviceLineCheckRequired($,header,line) {
    var check_list;
    var throw_map = common.hashMap();
    logmsg("====header数据为"+common.toJson(header))
    if(common.isNullOrEmpty(header.sales_area)){
        var msg = '销售区域不能为空;'
        throwMapLine(throw_map,msg);
    }else{
        var list=$.queryService.select("md_sale_zone_query").eq("des",header.sales_area).eq("execute_bu","CMBU").findAll();
        if (list.length<=0){
            var msg = '销售区域填写不正确;'
            throwMapLine(throw_map,msg);
        }
        //根据销售区域判断订单类型和业务类型
        if (header.sales_area=='CHN' || header.sales_area=='CHNINA'){
            if(header.log_work_group=='直销' || header.area_sub_no=='直销' || header.area_sub_no=='原材料&杂项'){
                header.order_type='国内组件'
                header.business_type='销售业务'
            }else{
                header.order_type='国际组件'
                header.business_type='销售业务'
            }

        }else{
            header.order_type='国际组件'
            if (header.sales_area.indexOf("RMA")>=0){
                header.business_type='RMA业务'
                if (common.isNullOrEmpty(header.area_sub_no)){
                    var msg = '区域细分字段必填;'
                    throwMapLine(throw_map,msg);
                }
            }else{
                header.business_type='销售业务'
                header.area_sub_no=null
            }
        }
    }
    logmsg("=========line=======" + line);
    if (common.isNullOrEmpty(line._row_num)) {
        throw_map.put("_row_num",null);
    }else {
        throw_map.put("_row_num",line._row_num + 1);
    }
    if (scpStrIsNullOrEmpty(line.qty)) {
        var msg = '发货通知明细Qty不能为空或为0';
        throwMapLine(throw_map,msg)
    }
    if (scpStrIsNullOrEmpty(line.shipping_advice_line_no)) {
        var msg = '发货通知行号不能为空'
        throwMapLine(throw_map,msg)
    }
    if (scpStrIsNullOrEmpty(line.inco_term)) {
        var msg = '发货通知明细贸易条款不能为空'
        throwMapLine(throw_map,msg)
    }
    if (scpStrIsNullOrEmpty(line.customer_inco_term)) {
        var msg = '发货通知明细客户贸易条款不能为空'
        throwMapLine(throw_map,msg)
    }
    if (scpStrIsNullOrEmpty(line.reservoir_area)) {
        var msg = '发货通知明细库区不能为空'
        throwMapLine(throw_map,msg)
    }
    if (scpStrIsNullOrEmpty(line.ac_set)) {
        var msg = '发货通知明细账套不能为空'
        throwMapLine(throw_map,msg)
    }
    if (scpStrIsNullOrEmpty(line.product_code)) {
        var msg = '发货通知明细产品不能为空'
        throwMapLine(throw_map,msg)
    }
    check_list=$.queryService.select("md_product").eq("code",line.product_code).findAll("id","cmbu","category1","type","name")
    if (check_list.length<=0){
        var msg = "产品填写错误！"
        throwMapLine(throw_map,msg);
    }else{
        //产品货物类型为组件时功率必填
        if (check_list[0].cmbu=='1'&&scpStrIsNullOrEmpty(line.power)){
            var msg = "产品货物类型为组件时功率不能为空或为0!"
            throwMapLine(throw_map,msg);
        }
        if(check_list[0].category1=='靠架'){
            //如果为靠架产品,那么明细的gpi为头的gpi
            line.customer_pi_number=header.pi_number
        }
        line.product_id=check_list[0].id
        line.product_type=check_list[0].type
        line.product_name=check_list[0].name
    }
    if (scpStrIsNullOrEmpty(line.customer_pi_number)) {
        var msg = '发货通知明细GPI不能为空'
        throwMapLine(throw_map,msg)
    }else{
        line.gpi_no=line.customer_pi_number
        line.customer_pi_number=null
    }


    if (header.order_type.indexOf("海外") >= 0) {
        if (scpStrIsNullOrEmpty(line.port_of_dest_location_name)) {
            var msg = '发货通知明细目的港不能为空'
            throwMapLine(throw_map,msg)
        }
        var destination_port_check = $.queryService.select("md_port_query").and("upper(name)='" + line.port_of_dest_location_name.toUpperCase() + "'").findAll();
        if(destination_port_check.size() <= 0){
            var msg = '发货通知明细目的港填写有误'
            throwMapLine(throw_map,msg)
        }else {
            line.port_of_dest_location_id = destination_port_check[0].id;
            line.port_of_dest_location_name = destination_port_check[0].name;
        }
    }else if (header.order_type.indexOf("国内") >= 0) {

    }
    if(!scpStrIsNullOrEmpty(line.port_of_dest_location_name)){
        check_list=$.queryService.select("md_port_query").and("upper(name)='" + line.port_of_dest_location_name.toUpperCase() + "'").findAll()
        if (check_list.length<=0){
            var msg = "目的港填写错误！"
            throwMapLine(throw_map,msg);
        }else{
            line.port_of_dest_location_id=check_list[0].id
            line.port_of_dest_location_name=check_list[0].name
            header.destination_port_id=check_list[0].id
            header.destination_port=check_list[0].name
        }
    }

    check_list=$.queryService.select("md_inco_term_query").eq("code",line.inco_term).findAll()
    if (check_list.length<=0){
        var msg = "贸易条款填写错误！"
        throwMapLine(throw_map,msg);
    }
    if(!common.isNullOrEmpty(line.ori_receiving_warehouse)){
        check_list=$.queryService.select("md_warehouse_query").eq("name",line.ori_receiving_warehouse).findAll()
        if (check_list.length<=0){
            var msg = "原始收货仓库填写错误！"
            throwMapLine(throw_map,msg);
        }
    }
    if(!common.isNullOrEmpty(line.max_model)){
        check_list=$.queryService.select("md_equipment_truck_query").eq("code",line.max_model).findAll()
        if (check_list.length<=0){
            var msg = "最大车型填写错误！"
            throwMapLine(throw_map,msg);
        }
    }
    check_list=$.queryService.select("md_clearing_company_query").eq("code",line.ac_set).findAll()
    if (check_list.length<=0){
        var msg = "账套填写错误！"
        throwMapLine(throw_map,msg);
    }
    if (!common.isNullOrEmpty(line.fob)){
        check_list= $.queryService.select("md_carrier_query").eq("name",line.fob).findAll()
        if (check_list.length<=0){
            var msg = "FOB填写错误！"
            throwMapLine(throw_map,msg);
        }
    }
    check_list=$.queryService.select("md_inco_term_query").eq("code",line.customer_inco_term).findAll()
    if (check_list.length<=0){
        var msg = "客户贸易条款填写错误！"
        throwMapLine(throw_map,msg);
    }
    if (!common.isNullOrEmpty(line.reservoir_area)){
        check_list=$.queryService.select("md_warehouse_area_query").eq("name",line.reservoir_area).findAll("id","code")
        if (check_list.length<=0){
            var msg = "库区填写错误！"
            throwMapLine(throw_map,msg);
        }else{
            line.reservoir_area_id=check_list[0].id
            line.reservoir_area_code=check_list[0].code
        }
    }
    //1.根据导入方式判断是否为国内外,国内添加签收人/联系方式/收货省份/收货城市/收货联系地址的校验
    //2.给目的地赋值
    var dest_location_return_map=common.hashMap();
    if(header.data_source=='input' || header.data_source=='manual'){
        if (header.order_type.indexOf('国内') >= 0){
            //说明为国内，校验联系人、电话、收货详细地址、省份、城市必填
            if (common.isNullOrEmpty(line.dest_contact_name) || common.isNullOrEmpty(line.dest_contact_tel) || common.isNullOrEmpty(line.dest_location_province)
                || common.isNullOrEmpty(line.dest_location_city) || common.isNullOrEmpty(line.dest_location_detail)){
                var msg = "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
                throwMapLine(throw_map,msg);
            }
            try {
                common.checkCity($, line.dest_location_province, line.dest_location_city)
            } catch (e) {
                throwMapLine(throw_map,e);
            }
            if (header.order_type=='国内组件'&&common.isNullOrEmpty(line.current_grading)){
                var msg = "国内组件电流分档不能为空"
                throwMapLine(throw_map,msg);
            }
            var provinceCityDataMap = common.hashMap();
            if (!common.isNullOrEmpty(line.dest_location_city)) {
                provinceCityDataMap = common.checkCity($,line.dest_location_province,line.dest_location_city);
            }else if (!common.isNullOrEmpty(line.dest_location_province)) {
                provinceCityDataMap = common.checkProvince($,line.dest_location_province);
            }
            dest_location_return_map= common.get_dest_location_id_inland($,provinceCityDataMap,line.dest_contact_name,line.dest_contact_tel,line.dest_location_detail,header.customer,line.dest_location_province,line.dest_location_city,header.channel)
        }else{
            if (line.inco_term=="DDP" || line.inco_term=="DAP"){
                dest_location_return_map= common.get_dest_location_id($,line.dest_contact_name,line.dest_contact_tel,line.dest_location_detail,header.customer,line.dest_location_province,line.dest_location_city)
            }else{
                //贸易条款不在上面三种的，直接取目的港的值
                dest_location_return_map.put("id",line.port_of_dest_location_id)
                dest_location_return_map.put("name",line.port_of_dest_location_name)
            }
        }
    }else{
        //接口导入,使用region判断是否为国内
        if (header.region=='CHN'){
            if (common.isNullOrEmpty(line.dest_contact_name) || common.isNullOrEmpty(line.dest_contact_tel) || common.isNullOrEmpty(line.dest_location_province)
                || common.isNullOrEmpty(line.dest_location_city) || common.isNullOrEmpty(line.dest_location_detail)){
                var msg = "国内订单:签收人/联系方式/收货省份/收货城市/收货联系地址都不能为空！"
                throwMapLine(throw_map,msg);
            }
            try {
                common.checkCity($, line.dest_location_province, line.dest_location_city)
            } catch (e) {
                throwMapLine(throw_map,e);
            }
            dest_location_return_map= common.get_dest_location_id($,line.dest_contact_name,line.dest_contact_tel,line.dest_location_detail,header.customer,line.dest_location_province,line.dest_location_city)
        }else{
            if (line.inco_term=="DDP" || line.inco_termd=="DAP"){
                dest_location_return_map= common.get_dest_location_id($,line.dest_contact_name,line.dest_contact_tel,line.dest_location_detail,header.customer,line.dest_location_province,line.dest_location_city)
            }else{
                //贸易条款不在上面三种的，直接取目的港的值
                dest_location_return_map.put("id",line.port_of_dest_location_id)
                dest_location_return_map.put("name",line.port_of_dest_location_name)
            }
        }
    }
    line.dest_location_id=dest_location_return_map.id
    line.dest_location_name=dest_location_return_map.name
    //如果每托片数和托数不为空且大于0，则未发放托数(unreleased_pallets)默认值=托数，已发放托数(released_pallets)默认值=0；否则两个字段默认值都=0
    if (!scpStrIsNullOrEmpty(line.pallets)&&!scpStrIsNullOrEmpty(line.qty_per_pallet)&&line.pallets>0&&line.qty_per_pallet>0){
        line.unreleased_pallets=common.isNullOrEmpty(line.pallets)?0:line.pallets
        line.released_pallets=0
    }else{
        line.unreleased_pallets=0
        line.released_pallets=0
    }
    if(common.isNullOrEmpty(line.pallets)){
        line.pallets=0
    }

}

//判断数字是否未填
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}
/*根据目的地省市区,联系人姓名电话和客户查询或者信息地址信息在tms中使用*/
common.get_dest_location_id=function($,contacts,tel,detail_address,customer,province,city){

    //customer去除特殊字符/截取15位字符
    if (!common.isNullOrEmpty(customer)) {
        customer = (common.excludeSpecial(customer)).substring(0,15);
    }
    var list=$.queryService.select("md_location_with_contact_query")
    if (common.isNullOrEmpty(contacts)){
        list.isNull("contact__name")
    }else{
        list.eq("contact__name",contacts)
    }
    if (common.isNullOrEmpty(tel)){
        list.isNull("contact__phone")
    }else{
        list.eq("contact__phone",tel)
    }
    if (common.isNullOrEmpty(detail_address)){
        list.isNull("description")
    }else{
        list.eq("description",detail_address)
    }
    // list=list.findAll("id","name","is_active")
    list=list.find(0, 50);
    logmsg("===查询到的地址数据为"+common.toJson(list))
    var update_list=common.arrayList()
    var return_map = common.hashMap();
    return_map.put("id",null);
    return_map.put("name",null);
    if (list.length==1){
        //如果匹配出一条数据，则直接返回目的地gid
        return_map.put("id",list[0].id)
        return_map.put("name",list[0].name)
        //如果该地址没激活需要激活
        if(list[0].is_active!='1'){
            list[0].is_active='1'
            update_list.add(list[0])
        }
    }else if(list.length>1){
        logmsg("length===========>1" + list.length)
        //如果匹配出多条数据，根据查询到的数据，用地址名称匹配发货通知头上的客户字段，有则直接使用
        for (var i = 0; i < list.length; i++) {
            var item=list[i];
            if(item.name && item.name.indexOf(customer)>=0){
                return_map.put("id",item.id)
                return_map.put("name",item.name)
                if(item.is_active!='1'){
                    item.is_active='1'
                    update_list.add(item)
                }
                break;
            }
        }
    }else{
        logmsg("length============0" + list.length)

    }
    //如果IS_ACTIVE字段不为Y则更新为Y
    if(update_list.length>0){
        $.queryService.batchUpdate("md_location", update_list,"IS_ACTIVE")
    }
    return return_map

}

// 发货通知头字段转为大写
function shippingAdviceUpper(header) {
    header.module_type=header.module_type==null?null:header.module_type.toUpperCase();  //货物类型-产品
    header.channel=header.channel==null?null:header.channel.toUpperCase();  //销售类型
    header.inco_termd=header.inco_term==null?null:header.inco_term.toUpperCase();  //贸易条款
    header.sales_area=header.sales_area==null?null:header.sales_area.toUpperCase();  //销售区域
    header.max_model=header.max_model==null?null:header.max_model.toUpperCase();  //最大车型
}
// 发货通知字段校验正确性
function checkShippingAdviceField($,header,lines,_row_nums) {
    var throw_map = common.hashMap();
    throw_map.put("_row_num",_row_nums);
    // 订单类型
    /*var check_list = $.queryService.select("choice").eq("category","order_type").eq("label",header.order_type).findAll()
    if (check_list.length<=0){
        var msg = "订单类型填写错误！";
        throwMapLine(throw_map,msg);
    }*/
    // 销售类型
    var check_list = $.queryService.select("choice").eq("category","channel_cmbu").eq("label",header.channel).findAll()
    if (check_list.length<=0){
        var msg = "销售类型填写错误！";
        throwMapLine(throw_map,msg);
    }
    //运输方式
    if(!common.isNullOrEmpty(header.transport_mode)){
        //用label或者value进行校验
        check_list=$.queryService.select("choice").eq("category","transport_mode").eq("label",header.transport_mode).findAll()
        var value_check_list=$.queryService.select("choice").eq("category","transport_mode").eq("value",header.transport_mode).findAll()
        if (check_list.length<=0&&value_check_list.length<=0){
            var msg = "运输方式填写错误！";
            throwMapLine(throw_map,msg);
        }else{
            header.transport_mode=check_list.length<=0?value_check_list[0].value:check_list[0].value
        }
    }
    if(common.isNullOrEmpty(header.sales_area)){
        var msg = '销售区域不能为空;'
        throwMapLine(throw_map,msg);
    }else{
        var list=$.queryService.select("md_sale_zone_query").eq("des",header.sales_area).eq("execute_bu","CMBU").findAll();
        if (list.length<=0){
            var msg = '销售区域填写不正确;'
            throwMapLine(throw_map,msg);
        }
        //根据销售区域判断订单类型和业务类型
        /*if (header.sales_area=='CHN' || header.sales_area=='CHNINA'){
            header.order_type='国内组件'
            header.business_type='销售业务'
        }else{
            header.order_type='国际组件'
            if (header.sales_area.indexOf("RMA")>=0){
                header.business_type='RMA业务'
                if (common.isNullOrEmpty(header.area_sub_no)){
                    var msg = '区域细分字段必填;'
                    throwMapLine(throw_map,msg);
                }
            }else{
                header.business_type='销售业务'
                header.area_sub_no=null
            }
        }*/
    }
    if(scpStrIsNullOrEmpty(header.log_work_group)){
         var msg ='物流工作组为空;'
         throwMapLine(throw_map,msg);
    }else{
         check_list = $.queryService.select("md_org_workinggroupsub_query").eq("bu__code","CMBU").eq("name",header.log_work_group).findAll("id");
         if (check_list.length<=0){
             var msg = '物流工作组填写不正确;'
             throwMapLine(throw_map,msg);
         }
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

//scp发货通知删除之前
eventHandlers.tm_in_scp_shipping_advice_query_delete_before = function ($, event) {
    var data = event.data.data;
    logger.info("进来的数据为"+common.toJson(data))
    var header=data.header
    var lines=data.line.rows
    if(header.business_type && header.business_type.indexOf("调拨")>=0 && !common.isNullOrEmpty(header.order_base_id)){
        logger.info("符合条件的数据")
        var email_list=common.arrayList()
        var user_list=common.arrayList()
        user_list.add(header.transfer_inland_user)//物流创建人
        user_list.add(header.insert_user)//发起人
        var userData = $.queryService.select("user").in("user_gid", user_list).findAll("email");
        userData.forEach(function (uer){
            if(!common.isNullOrEmpty(uer.email)){
                email_list.add(uer.email)
            }
        })
        if(header.order_base_no.indexOf("OB")<0){
            /*var inland_emails=$.queryService.select("md_base_data").eq("query_type","国内物流运输").findAll()
            logmsg("=======查到的国内固定邮件为"+inland_emails)
            if(inland_emails.size()>0){
                inland_emails.forEach(function (email){
                    email_list.add(email.des)
                })
            }*/
            lines.forEach(function (line){
                var count=$.queryService.select("tm_scp_shipping_advice_line").eq("order_base_line_id",line.order_base_line_id).ne("id",line.id).count
                if(count<=0){
                    //更新基础订单明细的调拨仓库
                    $.queryService.createUpdate("tm_order_base_line").eq("id",line.order_base_line_id).set("transfer_reservoir_area",null).update()
                }
            })
        }else{
            lines.forEach(function (line){
                var count=$.queryService.select("tm_scp_shipping_advice_line").eq("order_base_line_id",line.order_base_line_id).ne("id",line.id).count
                if(count<=0){
                    //更新发货通知明细的调拨仓库
                    $.queryService.createUpdate("tm_scp_shipping_advice_line").eq("id",line.order_base_line_id).set("transfer_reservoir_area",null).update()
                }
            })
        }
        logger.info("明细为"+common.toJson(lines))
        common.send_transfer_scp_email($,header,lines,email_list,'取消')
    }

}
