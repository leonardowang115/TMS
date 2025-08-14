function logmsg(msg) {
    common.getLogger("**********esbu_shipping_advice_grant.js**********").info(msg);
}
//发货通知-按通知发放
actions.esbuSaReleaseToObByLot = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====发货通知-按通知发放开始=====");
    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        logmsg("===row=====" +common.toJson(row))
        var args=[row.shipping_advice_no]
        logmsg("===args=====" +args)
        // 2、查询对应发货通知明细
        var linesData = $.queryService.select("tm_esbu_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).gt("unreleased_qty",0).findAll();
        logmsg("===linesData=====" +linesData.size())
        if (linesData.size() > 0) {
            var check_term_count = 0;
            var check_term_map = common.hashMap();
            for (var j = 0; j < linesData.length; j++) {
                if (_isNullOrEmpty(check_term_map[linesData[j].inco_term])) {
                    check_term_map[linesData[j].inco_term] = 1;
                    check_term_count++;
                }
            }
            if (_isNullOrEmpty(row.order_type)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
            }
            var check_term_map_length = 0;
            for (var key in check_term_map) {
                check_term_map_length++;
            }
            if (row.order_type.indexOf('国际') >= 0) {
                // 3、生成基础订单头
                var order_base_no = common.esbuCreateOrderBase($,row,linesData[0]);
                // 4、生成基础订单明细
                var total_map = common.esbuCreateOrderBaseLine($,linesData,order_base_no,row.order_type,row.customer);
                // 5、更新基础订单头的总片数
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
            }else {
                //国内发货通知-直接生成运输订单
                if (check_term_map_length > 1) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }
                // 3、生成运输订单头
                var order_no = common.esbuCreateOrderRelease($,row,linesData[0]);
                // 4、生成运输订单明细
                var total_map = common.esbuCreateOrderReleaseLine($,linesData,order_no,row.order_type,row.customer);
                // 5、更新运输订单头的总片数
                $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
            }

        }else {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.released", args, "默认内容");
        }
        // 5、更新发货通知未发放数量及状态
        $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").update();
        //更新发货通知明细
        var line_list=$.queryService.select("tm_esbu_shipping_advice_line_query").eq("shipping_advice_no",row.shipping_advice_no).findAll()
        var update_line_list=common.arrayList();
        line_list.forEach(function (line) {
            line.put("released_qty",line.qty)
            line.put("unreleased_qty",0)
            update_line_list.add(line)

        })
        if (update_line_list.length){
            $.queryService.batchUpdate("tm_esbu_shipping_advice_line", update_line_list,"released_qty","unreleased_qty")
        }
    }

    // 6、返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.released_success", args, "默认内容");
}
//发货通知发放生成基础订单
common.esbuCreateOrderBase=function ($,head,line) {
    logmsg("=====发货通知-按通知发放生成基础订单开始line====="+line.transport_mode);
    var order_base_no = $.businessNumberService.generateByCode("order_base_no");
    var order_base_map = common.hashMap();
    order_base_map.put("order_base_no",order_base_no); //基础订单号
    order_base_map.put("shipping_advice_id",head.id); //发货通知ID
    order_base_map.put("order_type",head.order_type);  //订单类型
    order_base_map.put("channel",head.channel);  //销售类型
    order_base_map.put("sales_area",head.sales_area); //销售区域
    order_base_map.put("sales_path",head.sales_path); //销售路径
    order_base_map.put("inco_term",head.inco_term);  //贸易条款
    order_base_map.put("budget_number",head.budget_number);  //预算号
    order_base_map.put("released_qty",0);  //已发放数量--0
    order_base_map.put("transport_mode",head.transport_mode); //运输方式
    order_base_map.put("business_type",head.business_type); //业务类型
    order_base_map.put("source_location_id",line.source_location_id);  //始发地
    order_base_map.put("dest_location_id",line.dest_location_id);  //目的地
    order_base_map.put("port_of_source_location_name",head.port_of_source_location_name);//起运港
    order_base_map.put("port_of_source_location_id",head.port_of_source_location_id);//起运港
    order_base_map.put("port_of_dest_location_id",head.port_of_dest_location_id);//目的港
    order_base_map.put("port_of_dest_location_name",head.port_of_dest_location_name);//目的港
    order_base_map.put("execute_bu","ESBU");  //bu
    order_base_map.put("data_source",head.data_source);  //数据来源
    order_base_map.put("early_pickup_date",head.early_pickup_date);  //预计提货时间
    order_base_map.put("new_ac_set",head.new_ac_set);  //账套
    order_base_map.put("cost_center",head.cost_center);  //成本中心
    order_base_map.put("customer",head.customer);  //客户
    order_base_map.put("ob_generate_source","esbu");  //基础订单生成来源
    if(!common.isNullOrEmpty(order_base_map.source_location_id)){
        var location_list=$.queryService.select("md_location_with_contact_query").eq("id",order_base_map.source_location_id).findAll()
        if (location_list.size()>0){
            order_base_map.put("source_location_name",location_list[0].name);
            order_base_map.put("source_location_postal",location_list[0].postal_code);
            order_base_map.put("source_location_country",location_list[0].country);
            order_base_map.put("source_location_province",location_list[0].province);
            order_base_map.put("source_location_city",location_list[0].city);
            order_base_map.put("source_location_district",location_list[0].district);
            order_base_map.put("source_location_description",location_list[0].description);
            order_base_map.put("source_location_contact_id",location_list[0].contact__id);
            order_base_map.put("source_location_contact",location_list[0].contact__name);
            order_base_map.put("source_location_contact_phone",location_list[0].contact__phone);
        }
    }
    if(!common.isNullOrEmpty(order_base_map.dest_location_id)){
        var location_list=$.queryService.select("md_location_with_contact_query").eq("id",order_base_map.dest_location_id).findAll()
        if (location_list.size()>0){
            order_base_map.put("dest_location_name",location_list[0].name);
            order_base_map.put("dest_location_postal",location_list[0].postal_code);
            order_base_map.put("dest_location_country",location_list[0].country);
            order_base_map.put("dest_location_province",location_list[0].province);
            order_base_map.put("dest_location_city",location_list[0].city);
            order_base_map.put("dest_location_district",location_list[0].district);
            order_base_map.put("dest_location_description",location_list[0].description);
            order_base_map.put("dest_location_contact_id",location_list[0].contact__id);
            order_base_map.put("dest_location_contact",location_list[0].contact__name);
            order_base_map.put("dest_location_contact_phone",location_list[0].contact__phone);
        }
    }
    $.queryService.insert("tm_order_base",order_base_map);
    return order_base_no;
}
//生成基础订单明细
common.esbuCreateOrderBaseLine = function($,linesData,order_base_no,order_type,customer,shipping_advice_line_length,is_inner) {
    var map = common.hashMap(); //记录汇总信息
    var acset_check_map = common.hashMap();  //库区基础数据
    var acset_list=$.queryService.select("md_clearing_company_query").findAll("code")//账套基础数据
    if(acset_list.length){
        acset_list.forEach(function (ac) {
            acset_check_map.put(ac.code,"1")
        })
    }
    var total_qty_count = 0;
    //定义总重量总体积和存放基础订单明细的产品list
    var type_list=common.arrayList()
    var total_free_qty_count = 0;  //总免费片数
    var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；

    var updateSdlList = common.arrayList(); //用于记录需要更新目的地的发货通知明细行号；
    for (var i = 0; i < linesData.length; i++) {
        total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量

        //校验贸易条款、结算公司
        if (i > 0) {
            if (linesData[i].inco_term != linesData[0].inco_term) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmCreateOrderBaseLine.different_inco_term");
            }
        }
        if(common.isNullOrEmpty(shipping_advice_line_length)){
            var order_base_line_no = order_base_no + '-' + common.PrefixInteger((i+1),5);
        }else{
            var order_base_line_no = order_base_no + '-' + common.PrefixInteger(shipping_advice_line_length+1,5);
        }
        logmsg("===========传进来的长度为"+shipping_advice_line_length)
        logmsg("===========生成的order_base_line_no为"+order_base_line_no)
        /*构造基础订单明细数据*/
        var order_base_line_map = common.hashMap();
        order_base_line_map.put("order_base_line_no",order_base_line_no); //基础订单明细XID
        var ob=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).find();
        order_base_line_map.put("order_base_id",ob.id); //基础订单GID
        order_base_line_map.put("shipping_advice_line_id",linesData[i].id); //发货通知ID
        order_base_line_map.put("shipping_advice_line_no",linesData[i].shipping_advice_line_no); //发货通知明细行号
        order_base_line_map.put("so",linesData[i].so) //so
        order_base_line_map.put("product_name",linesData[i].product_name)
        order_base_line_map.put("product_code",linesData[i].product_code)
        order_base_line_map.put("sizes",linesData[i].packaging_specifications)
        order_base_line_map.put("weight",linesData[i].weight_per_pallet)
        order_base_line_map.put("qty",linesData[i].unreleased_qty)  //Qty
        order_base_line_map.put("released_qty",0)  //Qty
        order_base_line_map.put("unreleased_qty",linesData[i].unreleased_qty)  //Qty
        order_base_line_map.put("source_location_id",linesData[i].source_location_id)  //Qty
        order_base_line_map.put("dest_location_id",linesData[i].dest_location_id)  //Qty
        if (!common.isNullOrEmpty(linesData[i].source_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].source_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].source_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].source_location_id] = location_check_list[0];
                }
            }
            if(!common.isNullOrEmpty(location_map[linesData[i].source_location_id])){
                order_base_line_map.put("source_contact_name",location_map[linesData[i].source_location_id].contact__name);  //发货联系人
                order_base_line_map.put("source_contact_tel",location_map[linesData[i].source_location_id].contact__phone);  //发货联系方式
                order_base_line_map.put("source_location_province",location_map[linesData[i].source_location_id].province);  //发货省份
                order_base_line_map.put("source_location_city",location_map[linesData[i].source_location_id].city);  //发货城市
                order_base_line_map.put("source_destination",location_map[linesData[i].source_location_id].description);  //发货详细地址
                order_base_line_map.put("source_location_name",location_map[linesData[i].source_location_id].name);  //发货地
            }
        }
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].dest_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].dest_location_id] = location_check_list[0];
                }else {
                    var args=[linesData[i].dest_location_id]
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.location_deleted", args, "默认内容");
                }
            }
            order_base_line_map.put("dest_location_description",location_map[linesData[i].dest_location_id].description);  //收货详细地址
            order_base_line_map.put("dest_location_name",location_map[linesData[i].dest_location_id].name);  //收货地
            order_base_line_map.put("dest_location_id",linesData[i].dest_location_id);  //收货地
        }

        logmsg("===========插入之前的line_map为"+order_base_line_map)
        $.queryService.insert("tm_order_base_line",order_base_line_map);
        logmsg("===========插入之后的line_map方法为"+order_base_line_map)
    }
    // 批量更新发货通知明细始发地gid
    if (updateSdlList.size() > 0) {
        $.queryService.batchUpdate("tm_bpm_shipping_advice_line", updateSdlList,"dest_location_id")
    }
    //根据基础订单明细的产品获取总重量和总体积
    map.put("total_qty_count",total_qty_count);
    return map;
}

// 根据产品列表计算总重量和总体积
common.esbu_shipping_advice_get_total_weight_and_volume = function($,type_list){
    var result_map=common.hashMap()
    var total_weight=0;
    var total_volume=0;
    type_list.forEach(function (type) {
        var list=$.queryService.select("md_sku_package_v").eq("sku",type).findAll()
        if (list.length){
            var per_weight=0
            var per_width=0
            var per_height=0
            var per_length=0
            for (var i = 0; i < list.length; i++) {
                if (list[i].per_weight>per_weight){
                    per_weight=list[i].per_weight
                }
                if (list[i].per_width>per_width){
                    per_width=list[i].per_width
                }
                if (list[i].per_height>per_height){
                    per_height=list[i].per_height
                }
                if (list[i].per_length>per_length){
                    per_length=list[i].per_length
                }
            }
            total_weight+=per_weight==null?0:parseFloat(per_weight)
            total_volume+=(per_width==null?0:parseFloat(per_width))*(per_height==null?0:parseFloat(per_height))*(per_length==null?0:parseFloat(per_length))
        }
    })
    result_map.put("total_weight",total_weight)
    result_map.put("total_volume",total_volume)
    return result_map
}
//判断数字是否未填
function esbuStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}
//发货通知-按数量发放
actions.esbuSaReleaseToObByQty = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var linesData = request.body.aux.linesData;
    var selectAll = request.body.aux.selectAll;
    var sd_gid_list = common.arrayList();
    var sdl_gid_list = common.arrayList();
    var is_oversea = false;
    if (rows[0].order_type.indexOf('国际') >= 0) {
        is_oversea = true;
    }
    // 0、校验头信息
    for (var i = 0; i < rows.length; i++) {
        sd_gid_list.add(rows[i].id);
        if (_isNullOrEmpty(rows[i].order_type)) {
            var args=[rows[i].shipping_advice_refer_id]
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.order_type_not_null", args, "默认内容");
        }
        if (i > 0) {
            if (rows[0].order_type != rows[i].order_type) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.different_order_type")
            }
        }
    }

    if (selectAll) {
        //把页面上没展示的明细也放进来
        var linesDataOther = $.queryService.select("tm_esbu_shipping_advice_line_query").in("shipping_advice_id",sd_gid_list).notIn("id",sdl_gid_list).gt("unreleased_qty",0).findAll();
        if (linesDataOther.length > 0) {
            linesData.addAll(linesDataOther);
        }
    }
    // 1、校验是否勾选发货通知明细
    if (esbuListIsNullOrEmpty(linesData)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.no_sp_line")
    }
    // 2、循环校验勾选的数据是否填写发放数量等
    for (var i = 0; i < linesData.length; i++) {

        var args=[linesData[i].shipping_advice_line_no]
        // 2.1、校验是否填写发放数量
        if (esbuStrIsNullOrEmpty(linesData[i].unreleased_qty)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.no_released_qty",args,'默认内容')
        }else if (linesData[i].unreleased_qty < 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.greater_zero",args,'默认内容')
        }
        // 2.2、校验发货数量是否小于等于未发放数量
        var total_released_qty = parseInt(linesData[i].unreleased_qty.toString()) + (esbuStrIsNullOrEmpty(linesData[i].released_qty) ? 0 : linesData[i].released_qty);
        if (total_released_qty > linesData[i].qty) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.not_greater_unreleased_qty",args,'默认内容')
        }else {
            // 更新已发放数量
            var last_unreleased_qty = linesData[i].qty - total_released_qty;
            var update = $.queryService.createUpdate("tm_esbu_shipping_advice_line").eq("id",linesData[i].id).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty);
            if (!_isNullOrEmpty(linesData[i].unreleased_pallets) && !_isNullOrEmpty(linesData[i].qty_per_pallet) && linesData[i].unreleased_pallets>0 && linesData[i].qty_per_pallet>0) {
                // 23-02-21 gaoyang 每托片数/托数/未发放托盘数不为空且大于0
                var multiple = Math.ceil(parseInt(linesData[i].unreleased_qty.toString())/parseInt(linesData[i].qty_per_pallet.toString())) //倍数-向上取整
                if (multiple >= linesData[i].unreleased_pallets) {
                    // 若算出的托数，大于等于未发放托数，则托数全部发放
                    update.set("unreleased_pallets",0).set("released_pallets",linesData[i].pallets);
                }else {
                    // 若算出的托数，小于未发放托数，则按倍数发放托数
                    update.set("unreleased_pallets",linesData[i].unreleased_pallets-multiple).set("released_pallets",linesData[i].released_pallets+multiple);
                    linesData[i].unreleased_pallets = multiple;
                }
            }
            update.update();
        }
    }

    if (is_oversea){
        //国际发货通知生成基础订单
        // 3、构造基础订单头
        var order_base_no = common.esbuCreateOrderBase($,rows[0],linesData[0]);
        // 4、构造基础订单明细
        var total_map = common.esbuCreateOrderBaseLine($,linesData,order_base_no,rows[0].order_type,rows[0].customer);
        // 5、更新基础订单头的总片数
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else{
        //国内发货通知直接生成运输订单
        // 3、生成运输订单头
        var order_no = common.esbuCreateOrderRelease($,rows[0],linesData[0]);
        // 4、生成运输订单明细
        var total_map = common.esbuCreateOrderReleaseLine($,linesData,order_no,rows[0].order_type,rows[0].customer);
        // 5、更新运输订单头的总片数
        $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
    }
    // 6、更新发货通知未发放数量及状态
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var qty_list=$.queryService.select("tm_esbu_shipping_advice_line_query").eq("shipping_advice_no",row.shipping_advice_no).findAll("released_qty","unreleased_qty","qty")
        logmsg("======明细的qty_list"+common.toJson(qty_list))
        var released_sum=0
        var unreleased_sum=0
        var qty_sum=0
        qty_list.forEach(function (item) {
            released_sum=released_sum+parseInt(item.released_qty)
            unreleased_sum=unreleased_sum+parseInt(item.unreleased_qty)
            qty_sum=qty_sum+parseInt(item.qty)
        })
        if (released_sum.toString() == qty_sum.toString()) {
            //全部发放
            $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").update();
        }else if (unreleased_sum.toString() == qty_sum.toString()) {
            //未发放
            $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",0).set("unreleased_qty",unreleased_sum).set("status","new").update();
        }else {
            //部分发放
            $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").update();
        }
    }
    // 7、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.released_success")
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

//发货通知生成运输订单
common.esbuCreateOrderRelease=function ($,head,line) {
    var order_no=$.businessNumberService.generateByCode("order_release_no");
    var order_release_map = common.hashMap();
    order_release_map.put("order_no",order_no);
    order_release_map.put("shipping_advice_id",head.id); //发货通知ID
    order_release_map.put("shipping_advice_no",head.shipping_advice_no); //发货通知
    order_release_map.put("order_type",head.order_type);  //订单类型
    order_release_map.put("channel",head.channel);  //销售类型
    // order_release_map.put("so",head.so);
    order_release_map.put("cost_center",head.cost_center);//成本中心
    order_release_map.put("new_ac_set",head.new_ac_set);//账套
    order_release_map.put("clearing_company",head.new_ac_set);//结算公司
    order_release_map.put("budget_number",head.budget_number);//预算号
    order_release_map.put("project_code",head.project_code);//项目编号
    order_release_map.put("project_name",head.project_name);//项目名称
    // order_release_map.put("delivery_time",line.delivery_time);//货好时间
    order_release_map.put("customer_name",head.customer); //Customer客户
    order_release_map.put("transport_mode",head.transport_mode);//运输方式
    order_release_map.put("order_type",head.order_type);//订单类型
    order_release_map.put("business_type",head.business_type); //业务类型
    order_release_map.put("equipment",head.equipment);//车型/箱型
    // order_release_map.put("area_sub_no",head.area_sub_no);//承运商
    order_release_map.put("early_pickup_date",head.early_pickup_date);//预计提货时间
    order_release_map.put("estimated_delivery_date",head.request_delivery_time);//要求送达日期
    order_release_map.put("execute_bu","ESBU");//BU
    order_release_map.put("or_generate_source","esbu");//数据生成来源
    order_release_map.put("source_location_id",line.source_location_id);  //起始地
    if(!common.isNullOrEmpty(order_release_map.source_location_id)){
        var location_list=$.queryService.select("md_location_with_contact_query").eq("id",order_release_map.source_location_id).findAll()
        if (location_list.size()>0){
            order_release_map.put("source_location_name",location_list[0].name);
            order_release_map.put("source_location_postal",location_list[0].postal_code);
            order_release_map.put("source_location_country",location_list[0].country);
            order_release_map.put("source_location_province",location_list[0].province);
            order_release_map.put("source_location_city",location_list[0].city);
            order_release_map.put("source_location_district",location_list[0].district);
            order_release_map.put("source_location_description",location_list[0].description);
            order_release_map.put("source_location_contact_id",location_list[0].contact__id);
            order_release_map.put("source_location_contact",location_list[0].contact__name);
            order_release_map.put("source_location_contact_phone",location_list[0].contact__phone);
        }
    }
    order_release_map.put("dest_location_id",line.dest_location_id);  //目的地
    if(!common.isNullOrEmpty(order_release_map.dest_location_id)){
        var location_list=$.queryService.select("md_location_with_contact_query").eq("id",order_release_map.dest_location_id).findAll()
        if (location_list.size()>0){
            order_release_map.put("dest_location_name",location_list[0].name);
            order_release_map.put("dest_location_postal",location_list[0].postal_code);
            order_release_map.put("dest_location_country",location_list[0].country);
            order_release_map.put("dest_location_province",location_list[0].province);
            order_release_map.put("dest_location_city",location_list[0].city);
            order_release_map.put("dest_location_district",location_list[0].district);
            order_release_map.put("dest_location_description",location_list[0].description);
            order_release_map.put("dest_location_contact_id",location_list[0].contact__id);
            order_release_map.put("dest_location_contact",location_list[0].contact__name);
            order_release_map.put("dest_location_contact_phone",location_list[0].contact__phone);
        }
    }
    $.queryService.insert("tm_order_release",order_release_map);
    return order_no;
}
//发货通知生成运输订单明细
common.esbuCreateOrderReleaseLine = function($,linesData,order_no,order_type,customer,shipping_advice_line_length,per_number) {
    var map = common.hashMap(); //记录汇总信息
    var acset_check_map = common.hashMap();  //库区基础数据
    var acset_list=$.queryService.select("md_clearing_company_query").findAll("code")//账套基础数据
    if(acset_list.length){
        acset_list.forEach(function (ac) {
            acset_check_map.put(ac.code,"1")
        })
    }
    var total_qty_count = 0;
    //定义总重量总体积和存放基础订单明细的产品list
    var type_list=common.arrayList()
    var total_free_qty_count = 0;  //总免费片数
    var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
    for (var i = 0; i < linesData.length; i++) {
        total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量
        if (i > 0) {
            if (linesData[i].inco_term != linesData[0].inco_term) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmCreateOrderBaseLine.different_inco_term");
            }
        }
        if(common.isNullOrEmpty(shipping_advice_line_length)){
            var order_line_no = order_no + '-' + common.PrefixInteger((i+1),5);
        }else{
            var order_line_no = order_no + '-' + $.businessNumberService.generateByCode("order_line_no");
        }
        logmsg("===========传进来的长度为"+shipping_advice_line_length)
        logmsg("===========生成的order_line_no为"+order_line_no)
        /*构造基础订单明细数据*/
        var order_release_line_map = common.hashMap();
        order_release_line_map.put("order_line_no",order_line_no); //运输订单明细行号
        var or=$.queryService.select("tm_order_release").eq("order_no",order_no).find();
        order_release_line_map.put("order_release_id",or.id); //运输订单id
        order_release_line_map.put("shipping_advice_id",linesData[i].shipping_advice_id); //发货通知ID
        order_release_line_map.put("shipping_advice_refer_id",linesData[i].shipping_advice_refer_id); //发货通知行号
        order_release_line_map.put("shipping_advice_no",linesData[i].shipping_advice_no); //发货通知单号
        order_release_line_map.put("shipping_advice_line_id",linesData[i].id); //发货通知明细id
        order_release_line_map.put("shipping_advice_line_no",linesData[i].shipping_advice_line_no); //发货通知明细行号
        order_release_line_map.put("product_name",linesData[i].product_name)
        order_release_line_map.put("product_code",linesData[i].product_code)
        order_release_line_map.put("qty",common.isNullOrEmpty(per_number)?linesData[i].unreleased_qty:per_number)  //Qty
        order_release_line_map.put("source_location_id",linesData[i].source_location_id)  //始发地id--库区
        if (!common.isNullOrEmpty(linesData[i].source_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].source_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].source_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].source_location_id] = location_check_list[0];
                }
            }
            if(!common.isNullOrEmpty(location_map[linesData[i].source_location_id])){
                order_release_line_map.put("source_contact_name",location_map[linesData[i].source_location_id].contact__name);  //发货联系人
                order_release_line_map.put("source_contact_tel",location_map[linesData[i].source_location_id].contact__phone);  //发货联系方式
                order_release_line_map.put("source_location_province",location_map[linesData[i].source_location_id].province);  //发货省份
                order_release_line_map.put("source_location_city",location_map[linesData[i].source_location_id].city);  //发货城市
                order_release_line_map.put("source_destination",location_map[linesData[i].source_location_id].description);  //发货详细地址
                order_release_line_map.put("source_location_name",location_map[linesData[i].source_location_id].name);  //发货地
            }
        }
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].dest_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].dest_location_id] = location_check_list[0];
                }else {
                    var args=[linesData[i].dest_location_id]
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.location_deleted", args, "默认内容");
                }
            }
            order_release_line_map.put("dest_location_description",location_map[linesData[i].dest_location_id].description);  //收货详细地址
            order_release_line_map.put("dest_location_name",location_map[linesData[i].dest_location_id].name);  //收货地
            order_release_line_map.put("dest_location_id",linesData[i].dest_location_id);  //收货地
        }

        logmsg("===========插入之前的line_map为"+order_release_line_map)
        $.queryService.insert("tm_order_release_line",order_release_line_map);
        logmsg("===========插入之后的line_map方法为"+order_release_line_map)
    }
    map.put("total_qty_count",total_qty_count);
    return map;
}
//发货通知-取消发放
actions.esbuSaReleaseCancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====取消发放开始=====" + rows);
    var sd_id_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        sd_id_list.add(rows[i].shipping_advice_id)
    }
    var is_oversea=true;
    if(rows[0].order_type.indexOf("国内")>=0){
        is_oversea=false
    }
    logmsg("===是否国际业务"+is_oversea)
    //判断不能
    var status_list=common.arrayList()
    status_list.add("new")
    status_list.add("release_cancel")
    if(is_oversea){
        var ob_no_list=$.queryService.select("tm_order_base_line_with_ob").in("shipping_advice_id",sd_id_list).notIn("ob__status",status_list).findAll("ob__order_base_no")
        if (ob_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseCancel.not_new_or_cancel", [ob_no_list[0].ob__order_base_no], "默认内容");
        }
    }else{
        var or_no_list=$.queryService.select("tm_order_release").in("shipping_advice_id",sd_id_list).ne("confirm_status","NEW").findAll("order_no")
        if (or_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseCancel.not_new_order", [or_no_list[0].order_no], "默认内容");
        }
    }


    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        //校验对应的基础订单是否生成订舱委托事件
        if(is_oversea){
            var ob_list=$.queryService.select("tm_order_base_query").eq("shipping_advice_id",row.id).findAll("id")
            if (ob_list.length){
                var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",ob_list[0].id).orderBy("insert_date","DESC").findAll("bl_event_code");
                if (bl_event_list.length>0){
                    for (var k = 0; k < bl_event_list.length; k++) {
                        if(bl_event_list[k].bl_event_code=='booking_commission'){
                            throw  row.shipping_advice_no+$.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseCancel.booking_commission");
                        }else if(bl_event_list[k].bl_event_code=='booking_cancel'){
                            break;
                        }
                    }
                }
            }
        }
        // 2、更新发货通知明细的 已发放数量为0，未发放数量为qty
        var sdl_list=$.queryService.select("tm_esbu_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).findAll()
        sdl_list.forEach(function (item){
            item.put("released_qty",0)
            item.put("unreleased_qty",item.qty)
            item.put("released_pallets",0)
            item.put("unreleased_pallets",item.pallets)
        })
        $.queryService.batchUpdate("tm_esbu_shipping_advice_line", sdl_list,"released_qty","unreleased_qty")

        // 3、删除基础订单及明细
        if(is_oversea){
            $.queryService.delete("tm_order_base").eq("shipping_advice_id",row.id).execute();
            $.queryService.delete("tm_order_base_line").eq("shipping_advice_id",row.id).execute();
        }else{
            $.queryService.delete("tm_order_release").eq("shipping_advice_id",row.id).execute();
            $.queryService.delete("tm_order_release_line").eq("shipping_advice_id",row.id).execute();
        }

        // 4、回调发货通知头状态及发放总数量
        row.put("released_qty",0)
        row.put("unreleased_qty",row.qty)
        row.put("status","release_cancel")
        $.queryService.update("tm_esbu_shipping_advice",row,"released_qty","unreleased_qty","status")

    }

    // 6、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseCancel.back_success");

}
//判断list是否为空
function esbuListIsNullOrEmpty(list) {
    if (list == null || list.size() <= 0) {
        return true;
    }else {
        return false;
    }
}

//储能-发货通知-按车次发放打开panel
actions.esbuOpenCcreleasePanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("=====esbuOpenCcreleasePanel=====rows=============" + common.toJson(rows))
    logmsg("=====esbuOpenCcreleasePanel=====aux=============" + common.toJson(aux))
    //明细数据
    var linesData = aux.linesData;
    var map = common.hashMap();



    if (linesData.size()!=1) {
        throw '必须勾选1条明细进行操作'
    }
    map.put("per_number",0);
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'esbuOpenCcreleasePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'esbuOpenCcreleasePanel.showDialog',
        'rawEventData': 'data'
    }))
}


//储能-发货通知-按车次发放确认按钮
actions.esbuOpenCcreleasePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    //每车数量
    var per_number = aux.esbuOpenCcreleasePanel.per_number
    var rows = aux.rows
    var linesData = aux.linesData
    logmsg("=====esbuOpenCcreleasePanelSubmit=====rows=============" + common.toJson(rows))
    logmsg("=====esbuOpenCcreleasePanelSubmit=====aux=============" + common.toJson(aux))
    if(per_number<=0){
        throw '每车数量必须大于1'
    }else if(per_number>linesData[0].unreleased_qty){
        throw '每车数量不能大于明细总数量'
    }
    var numbers=parseInt((linesData[0].unreleased_qty/per_number))
    logmsg("===计算的数量为"+numbers)
    logmsg("=====发货通知-按通知发放开始=====");
    // 1、循环发货通知
    for (var i = 0; i < numbers; i++) {
        // 1、生成运输订单头
        var order_no = common.esbuCreateOrderRelease($,rows[0],linesData[0]);
        // 2、生成运输订单明细
        var total_map = common.esbuCreateOrderReleaseLine($,linesData,order_no,rows[0].order_type,rows[0].customer,null,per_number);
        // 3、更新运输订单头的总片数
        $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
        //更新发货通知明细数量
        $.queryService.createUpdate("tm_esbu_shipping_advice_line").eq("id",linesData[0].id).set("released_qty",linesData[0].released_qty+per_number).set("unreleased_qty",linesData[0].qty-(per_number+linesData[0].released_qty)).update()
        linesData[0]=$.queryService.select("tm_esbu_shipping_advice_line").eq("id",linesData[0].id).find()
    }
    var row = rows[0];
    var qty_list=$.queryService.select("tm_esbu_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).findAll("released_qty","unreleased_qty","qty")
    logmsg("======明细的qty_list"+common.toJson(qty_list))
    var released_sum=0
    var unreleased_sum=0
    var qty_sum=0
    qty_list.forEach(function (item) {
        released_sum=released_sum+parseInt(item.released_qty)
        unreleased_sum=unreleased_sum+parseInt(item.unreleased_qty)
        qty_sum=qty_sum+parseInt(item.qty)
    })
    if (released_sum.toString() == qty_sum.toString()) {
        //全部发放
        $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").update();
    }else if (unreleased_sum.toString() == qty_sum.toString()) {
        //未发放
        $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",0).set("unreleased_qty",unreleased_sum).set("status","new").update();
    }else {
        //部分发放
        $.queryService.createUpdate("tm_esbu_shipping_advice").eq("id",row.id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").update();
    }
    // 6、返回信息
    response.code = "none";
    response.message = '发放成功';
}