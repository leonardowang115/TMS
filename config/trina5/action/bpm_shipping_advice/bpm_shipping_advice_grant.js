function logmsg(msg) {
    common.getLogger("**********bpm_shipping_advice_grant.js**********").info(msg);
}
actions.bpmSaReleaseToObByLot = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====发货通知-按通知发放开始=====");
    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var args=[row.shipping_advice_no]
        // 2、查询对应发货通知明细
        var linesData = $.queryService.select("tm_bpm_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).gt("unreleased_qty",0).findAll();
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
                var order_base_no = common.bpmCreateOrderBase($,row,linesData[0]);
                // 4、生成基础订单明细
                var total_map = common.bpmCreateOrderBaseLine($,linesData,order_base_no,row);
                // 5、更新基础订单头的总功率和总片数
                var total_mw = bpmStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
            }else {
                //国内发货通知-直接生成运输订单
                if (check_term_map_length > 1) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }
                // 3、生成运输订单头
                var order_no = common.bpmCreateOrderRelease($,row,linesData[0]);
                // 4、生成运输订单明细
                var total_map = common.bpmCreateOrderReleaseLine($,linesData,order_no,row.order_type,row.customer);
                // 5、更新运输订单头的总功率和总片数
                var total_mw = bpmStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
                $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
            }

        }else {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.released", args, "默认内容");
        }
        // 5、更新发货通知未发放数量及状态
        $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("released_pallets",row.pallets).set("unreleased_pallets",0).set("status","released").update();
        //更新发货通知明细
        var line_list=$.queryService.select("tm_bpm_shipping_advice_line_query").eq("shipping_advice_no",row.shipping_advice_no).findAll()
        var update_line_list=common.arrayList();
        line_list.forEach(function (line) {
            line.put("released_qty",line.qty)
            line.put("unreleased_qty",0)
            line.put("released_pallets",line.pallets)
            line.put("unreleased_pallets",0)
                update_line_list.add(line)

        })
        if (update_line_list.length){
            $.queryService.batchUpdate("tm_bpm_shipping_advice_line", update_line_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
        }
    }

    // 6、返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.released_success", args, "默认内容");
}
//发货通知发放生成基础订单
common.bpmCreateOrderBase=function ($,head,line) {
    logmsg("=====发货通知-按通知发放生成基础订单开始line====="+line.transport_mode);
    var order_base_no = $.businessNumberService.generateByCode("order_base_no");
    var order_base_map = common.hashMap();
    var source_location_map = common.hashMap();
    var dest_location_map = common.hashMap();

    order_base_map.put("order_base_no",order_base_no); //基础订单号
    order_base_map.put("shipping_advice_id",head.id); //发货通知ID
    order_base_map.put("order_type",head.order_type);  //订单类型
    order_base_map.put("rr_quarter",head.sales_quarter);  //销售季度
    order_base_map.put("channel",head.channel);  //销售类型
    order_base_map.put("sales_area",head.sales_area); //销售区域
    order_base_map.put("pi_number",line.customer_pi_number);  //GPI NO.
    logmsg("ine.customer_pi_number:" + line.customer_pi_number)
    order_base_map.put("opi_number",line.customer_pi_number);  //OPI NO.
    order_base_map.put("inco_term",line.inco_term);  //贸易条款
    order_base_map.put("released_qty",0);  //已发放数量--0
    order_base_map.put("clearing_company",line.ac_set);  //账套
    order_base_map.put("terminal_customer",head.terminal_customer);  //最终客户
    order_base_map.put("transport_mode",line.transport_mode); //运输方式
    order_base_map.put("business_type",head.business_type); //业务类型
    order_base_map.put("execute_bu",head.execute_bu); //执行bu
    order_base_map.put("shipping_advice_refer_id",head.shipping_advice_no); //发货通知行号
    logger.info("line.head============="+head.shipping_advice_no)

    if (line.inco_term != 'FCA') {
        order_base_map.put("port_of_dest_location_id",line.port_of_dest_location_id);  //到货港-目的港
        order_base_map.put("port_of_dest_location_name",line.port_of_dest_location_name);  //到货港-目的港
    }
     logmsg("======始发地1"+line.source_location_name)
     order_base_map.put("source_location_name",line.source_location_name);  //始发地

     logmsg("======目的地"+line.dest_location_name)
    order_base_map.put("dest_location_name",line.dest_location_name);  //目的地

    order_base_map.put("max_model",line.max_model);  //车型-最大车型
    order_base_map.put("log_work_group",head.log_work_group);  //物流工作组
    order_base_map.put("execute_bu",head.execute_bu);  //bu
    order_base_map.put("data_source",head.data_source);  //数据来源
    order_base_map.put("region",head.region);  //实际发货区域
    order_base_map.put("ob_generate_source","bpm");  //数据来源
    $.queryService.insert("tm_order_base",order_base_map);
    return order_base_no;
}
//发货通知生成基础订单明细
common.bpmCreateOrderBaseLine = function($,linesData,order_base_no,headOre,shipping_advice_line_length,is_inner) {
    var map = common.hashMap(); //记录汇总信息
    var acset_check_map = common.hashMap();  //库区基础数据
    var acset_list=$.queryService.select("md_clearing_company_query").findAll("code")//账套基础数据
    if(acset_list.length){
        acset_list.forEach(function (ac) {
            acset_check_map.put(ac.code,"1")
        })
    }
    var total_power_count = 0;
    var total_qty_count = 0;
    //定义总重量总体积和存放基础订单明细的产品list
    var type_list=common.arrayList()
    var total_free_qty_count = 0;  //总免费片数

    var updateSdlList = common.arrayList(); //用于记录需要更新目的地的发货通知明细行号；
    for (var i = 0; i < linesData.length; i++) {
        total_power_count = total_power_count + linesData[i].power*linesData[i].unreleased_qty; //累加功率？累加总功率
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
        order_base_line_map.put("shipping_advice_id",headOre.id); //发货通知ID
        order_base_line_map.put("shipping_advice_line_id",linesData[i].id); //发货通知明细id
        order_base_line_map.put("shipping_advice_line_no",linesData[i].shipping_advice_line_no); //发货通知明细id
        order_base_line_map.put("shipping_advice_no",headOre.shipping_advice_no); //发货通知号
        order_base_line_map.put("shipping_advice_refer_id",headOre.shipping_advice_no); //发货通知行号
        logger.info("linesData=========="+linesData[i].shipping_advice_line_no)
        logger.info("headOre=========="+headOre.shipping_advice_no)
       // =====始发地=========
        logmsg("======始发地1"+linesData[i].source_location_name)
        order_base_line_map.put("source_location_name",linesData[i].source_location_name);  //始发地
        order_base_line_map.put("source_destination",linesData[i].source_location_detail);  //始发地详细地址
        order_base_line_map.put("source_contact_name",linesData[i].source_location_contact);  //始发地联系人
        order_base_line_map.put("source_contact_tel",linesData[i].source_location_contact_phone);  //始发地联系电话
        order_base_line_map.put("source_location_province",linesData[i].source_location_province);
        order_base_line_map.put("source_location_city",linesData[i].source_location_city);
        order_base_line_map.put("source_location_district",linesData[i].source_location_district);

          logmsg("======目的地"+linesData[i].dest_location_name)
        order_base_line_map.put("dest_location_name",linesData[i].dest_location_name);  //目的地
        order_base_line_map.put("dest_location_province",linesData[i].dest_location_province);
        order_base_line_map.put("dest_location_city",linesData[i].dest_location_city);
         order_base_line_map.put("dest_location_district",linesData[i].dest_location_district);
        order_base_line_map.put("dest_location_detail",linesData[i].dest_location_detail);  //目的地详细地址
        order_base_line_map.put("dest_contact_name",linesData[i].dest_location_contact);  //目的地联系人
        order_base_line_map.put("dest_contact_tel",linesData[i].dest_location_contact_phone);  //目的地地联系电话

        order_base_line_map.put("out_so",linesData[i].out_so) //外部so
        order_base_line_map.put("out_so_line_no",linesData[i].out_so_line_no) //外部so行号
        order_base_line_map.put("so",linesData[i].so) //内部so
        order_base_line_map.put("so_line_no",linesData[i].so_line_no) //SO行号
        order_base_line_map.put("sales_path",linesData[i].sales_path) //销售路径/交易路径
        order_base_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id) //目的港
        order_base_line_map.put("port_of_dest_location_name",linesData[i].port_of_dest_location_name) //目的港名称
        order_base_line_map.put("inco_term",linesData[i].inco_term) //贸易条款
        order_base_line_map.put("customer_inco_term",linesData[i].customer_inco_term) //客户贸易条款
        order_base_line_map.put("required_delivery_date",linesData[i].required_delivery_date) //要求交货日期
        order_base_line_map.put("signatory",linesData[i].dest_contact_name) //签收人
        order_base_line_map.put("tel",linesData[i].dest_contact_tel) //联系方式
        order_base_line_map.put("max_model",linesData[i].max_model) //最大车型
        order_base_line_map.put("is_mixed",linesData[i].is_mixed) //能否混装
        order_base_line_map.put("terminal_customer",linesData[i].terminal_customer);  //最终客户
        order_base_line_map.put("new_ac_set",linesData[i].ac_set) //账套
        order_base_line_map.put("supplier",linesData[i].supplier_name) //供应商
        order_base_line_map.put("weight",linesData[i].weight) //重量
        order_base_line_map.put("execute_bu",linesData[i].execute_bu)
        if (headOre.order_type == '国际料件' || headOre.order_type == '国际组件') {
            order_base_line_map.put("ac_set",linesData[i].ac_set)
        }else{
            var index=common.isNullOrEmpty(linesData[i].gpi_no)?-1:linesData[i].gpi_no.indexOf("-")
            if (index>0){
                var ac_set=linesData[i].gpi_no.substring(0,index)
                if (!common.isNullOrEmpty(acset_check_map.get(ac_set))){
                    order_base_line_map.put("ac_set",ac_set) //结算公司
                }else{
                    order_base_line_map.put("ac_set",null) //结算公司
                }
            }else{
                order_base_line_map.put("ac_set",null) //结算公司
            }
        }
        order_base_line_map.put("bonded_status",linesData[i].bonded_status)  //保税状态
        order_base_line_map.put("gpi_no",linesData[i].gpi_no)  //GPI No.
        order_base_line_map.put("lot_no",linesData[i].lot_no) //Lot No.
        order_base_line_map.put("actual_source_location",linesData[i].actual_source_location) //实际发货区域
        order_base_line_map.put("busbar",linesData[i].busbar) //Busbar
        order_base_line_map.put("color",linesData[i].color)  //Color
        order_base_line_map.put("terminal",linesData[i].terminal) //端子
        order_base_line_map.put("pcs_source",linesData[i].pcs_source) //片源
        order_base_line_map.put("remark",linesData[i].remark) //备注
        order_base_line_map.put("inbound_pi",linesData[i].inbound_pi) //入区PI
        order_base_line_map.put("dest_location_detail",linesData[i].dest_location_detail)  //收货详细地址
        order_base_line_map.put("package",linesData[i].package) //大小包装
        order_base_line_map.put("ctr",linesData[i].ctr) //CTR
        order_base_line_map.put("product_id",linesData[i].product_id)
        order_base_line_map.put("product_name",linesData[i].product_name)
        order_base_line_map.put("product_type",linesData[i].product_type)
        order_base_line_map.put("product_code",linesData[i].product_code)
        order_base_line_map.put("dest_location_province",linesData[i].dest_location_province) //收货省份
        order_base_line_map.put("dest_location_city",linesData[i].dest_location_city) //收货城市
        order_base_line_map.put("power",linesData[i].power)  //功率
        order_base_line_map.put("qty",linesData[i].unreleased_qty)  //Qty
        order_base_line_map.put("released_qty",0)  //Qty
        order_base_line_map.put("unreleased_qty",linesData[i].unreleased_qty)  //Qty

        if (!is_inner) {
            var check_is_free_qty_length=$.queryService.select("tm_order_base_line").eq("is_free_qty","1").eq("id",linesData[i].id).count();
            if (check_is_free_qty_length <= 0) {
                if (((linesData[i].unreleased_qty + linesData[i].released_qty) == linesData[i].qty) && !_isNullOrEmpty(linesData[i].free_qty) && linesData[i].free_qty > 0) {
                    total_free_qty_count = total_free_qty_count + parseInt(linesData[i].free_qty);
                    order_base_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
                    order_base_line_map.put("is_free_qty",'1')  //is_free_qty
                }else {
                    order_base_line_map.put("free_qty",0)  //free_qty
                    order_base_line_map.put("is_free_qty",'0')  //is_free_qty
                }
            }
        }else {
            total_free_qty_count = total_free_qty_count + parseInt(linesData[i].free_qty);
            order_base_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
            order_base_line_map.put("is_free_qty",'1')  //is_free_qty
        }

        order_base_line_map.put("qty_per_pallet",linesData[i].qty_per_pallet)  //每托片数(单托数量)
        order_base_line_map.put("pallets",linesData[i].unreleased_pallets)  //托盘数-发放托盘数
        order_base_line_map.put("unreleased_pallets",linesData[i].unreleased_pallets)  //未发放托盘数-发放托盘数
        order_base_line_map.put("released_pallets",0)  //已发放托盘数-0
        order_base_line_map.put("single_left_piece",linesData[i].single_left_piece)  //单托剩余片数-单托剩余片数
        order_base_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id)  //目的港id--港口
        order_base_line_map.put("source_location_id",linesData[i].reservoir_area_id)  //始发地id--库区
        order_base_line_map.put("total_w",linesData[i].power*linesData[i].unreleased_qty)  //Vol(W)
        logmsg("===========插入之前的line_map为"+order_base_line_map)
        $.queryService.insert("tm_order_base_line",order_base_line_map);
        logmsg("===========插入之后的line_map方法为"+order_base_line_map)
    }
    // 批量更新发货通知明细始发地gid
    if (updateSdlList.size() > 0) {
        $.queryService.batchUpdate("tm_bpm_shipping_advice_line", updateSdlList,"dest_location_id")
    }
    //根据基础订单明细的产品获取总重量和总体积
    var weight_volume_map=common.bpm_shipping_advice_get_total_weight_and_volume($,type_list)
    map.put("total_power_count",total_power_count);
    map.put("total_qty_count",total_qty_count);
    map.put("total_free_qty_count",total_free_qty_count);
    map.put("total_weight",weight_volume_map.total_weight);
    map.put("total_volume",weight_volume_map.total_volume);
    return map;
}
// 根据产品列表计算总重量和总体积
common.bpm_shipping_advice_get_total_weight_and_volume = function($,type_list){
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
function bpmStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}


//发货通知-按数量发放
actions.bpmSaReleaseToObByQty = function($,namespace, request, response) {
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
        var linesDataOther = $.queryService.select("tm_bpm_shipping_advice_line_query").in("shipping_advice_id",sd_gid_list).notIn("id",sdl_gid_list).gt("unreleased_qty",0).findAll();
        if (linesDataOther.length > 0) {
            linesData.addAll(linesDataOther);
        }
    }
    // 1、校验是否勾选发货通知明细
    if (bpmListIsNullOrEmpty(linesData)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.no_sp_line")
    }
    // 2、循环校验勾选的数据是否填写发放数量等
    for (var i = 0; i < linesData.length; i++) {

        var args=[linesData[i].shipping_advice_line_no]
        // 2.1、校验是否填写发放数量
        if (bpmStrIsNullOrEmpty(linesData[i].unreleased_qty)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.no_released_qty",args,'默认内容')
        }else if (linesData[i].unreleased_qty < 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.greater_zero",args,'默认内容')
        }
        // 2.2、校验发货数量是否小于等于未发放数量
        var total_released_qty = parseInt(linesData[i].unreleased_qty.toString()) + (bpmStrIsNullOrEmpty(linesData[i].released_qty) ? 0 : linesData[i].released_qty);
        if (total_released_qty > linesData[i].qty) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.not_greater_unreleased_qty",args,'默认内容')
        }else {
            // 更新已发放数量
            var last_unreleased_qty = linesData[i].qty - total_released_qty;
            var update = $.queryService.createUpdate("tm_bpm_shipping_advice_line").eq("id",linesData[i].id).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty);
            var unreleasedPallets = linesData[i].pallets - (common.isNullOrEmpty(linesData[i].released_pallets) ? 0 : linesData[i].released_pallets)
            logmsg("======unreleasedPallets===111111111===" + unreleasedPallets);
            logmsg("======linesData[i].unreleased_pallets===111111111===" + linesData[i].unreleased_pallets);
            if (!common.isNullOrEmpty(unreleasedPallets) && unreleasedPallets > 0) {
              linesData[i].unreleased_pallets = unreleasedPallets;
            }
            logmsg("======linesData[i].unreleased_pallets===222222222===" + linesData[i].unreleased_pallets);
            var qtyPerPallet = linesData[i].qty_per_pallet;
            logmsg("======qtyPerPallet===111111111===" + qtyPerPallet);
            if (!common.isNullOrEmpty(linesData[i].pallets) && !common.isNullOrEmpty(linesData[i].qty) && (common.isNullOrEmpty(qtyPerPallet) || qtyPerPallet <= 0) && linesData[i].pallets > 0 && linesData[i].qty > 0) {
              qtyPerPallet = Math.ceil(parseInt(linesData[i].qty.toString())/parseInt(linesData[i].pallets.toString())) //倍数-向上取整
            }
            logmsg("======qtyPerPallet===222222222===" + qtyPerPallet);
            if (!_isNullOrEmpty(linesData[i].unreleased_pallets) && !_isNullOrEmpty(qtyPerPallet) && linesData[i].unreleased_pallets>0 && qtyPerPallet>0) {
                // 23-02-21 gaoyang 每托片数/托数/未发放托盘数不为空且大于0
                var multiple = Math.ceil(parseInt(linesData[i].unreleased_qty.toString())/parseInt(qtyPerPallet.toString())) //倍数-向上取整
                if (multiple >= linesData[i].unreleased_pallets) {
                    // 若算出的托数，大于等于未发放托数，则托数全部发放
                    update.set("unreleased_pallets",0).set("released_pallets",linesData[i].pallets);
                }else {
                    // 若算出的托数，小于未发放托数，则按倍数发放托数
                    update.set("unreleased_pallets",linesData[i].unreleased_pallets-multiple).set("released_pallets",linesData[i].released_pallets+multiple);
                    linesData[i].unreleased_pallets = multiple;
                }
            }else{
                update.set("unreleased_pallets",0).set("released_pallets",linesData[i].pallets);
            }
            update.update();
        }
    }

    if (is_oversea){
        //国际发货通知生成基础订单
        // 3、构造基础订单头
        var order_base_no = common.bpmCreateOrderBase($,rows[0],linesData[0]);
        // 4、构造基础订单明细
        var total_map = common.bpmCreateOrderBaseLine($,linesData,order_base_no,rows[0]);
        // 5、更新基础订单头的总功率和总片数
        var total_mw = bpmStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else{
        //国内发货通知直接生成运输订单
        // 3、生成运输订单头
        var order_no = common.bpmCreateOrderRelease($,rows[0],linesData[0]);
        // 4、生成运输订单明细
        var total_map = common.bpmCreateOrderReleaseLine($,linesData,order_no,rows[0].order_type,rows[0].customer);
        // 5、更新运输订单头的总功率和总片数
        var total_mw = bpmStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
    }
    // 6、更新发货通知未发放数量及状态
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var qty_list=$.queryService.select("tm_bpm_shipping_advice_line_query").eq("shipping_advice_no",row.shipping_advice_no).findAll("released_qty","unreleased_qty","qty")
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
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").update();
        }else if (unreleased_sum.toString() == qty_sum.toString()) {
            //未发放
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",0).set("unreleased_qty",unreleased_sum).set("status","new").update();
        }else {
            //部分发放
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").update();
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

//判断list是否为空
function bpmListIsNullOrEmpty(list) {
    if (list == null || list.size() <= 0) {
        return true;
    }else {
        return false;
    }
}

common.bpmCreateOrderRelease=function ($,head,line) {
    var order_no=$.businessNumberService.generateByCode("order_release_no");
    var order_release_map = common.hashMap();
    var source_location_map = common.hashMap();
    var dest_location_map = common.hashMap();
    order_release_map.put("order_no",order_no);
    order_release_map.put("shipping_advice_id",head.id); //发货通知ID
    order_release_map.put("shipping_advice_no",head.shipping_advice_no); //发货通知
    order_release_map.put("order_type",head.order_type);  //订单类型
    order_release_map.put("channel",head.channel);  //销售类型
    order_release_map.put("cost_center",line.cost_center);//成本中心
    order_release_map.put("delivery_time",line.delivery_time);//货好时间
    order_release_map.put("budget_number",head.budget_number);
    order_release_map.put("region",head.region); //Region
    order_release_map.put("sales_area",head.sales_area); //销售区域
    order_release_map.put("customer_name",head.customer); //Customer 项目/客户
    order_release_map.put("pi_no",head.pi_number);  //GPI NO.
    order_release_map.put("inco_term",line.inco_term);  //贸易条款
    order_release_map.put("customer_inco_term",line.customer_inco_term);  //客户贸易条款
    order_release_map.put("clearing_company",line.ac_set);  //账套
    order_release_map.put("transport_mode",line.transport_mode); //运输方式
    order_release_map.put("business_type",head.business_type); //业务类型
    if (line.inco_term != 'FCA') {
        order_release_map.put("port_of_dest_location_id",line.port_of_dest_location_id);  //到货港-目的港
        order_release_map.put("port_of_dest_location_name",line.port_of_dest_location_name);  //到货港-目的港
    }
    // 始发地
    logmsg("======始发地"+line.source_location_name)
    //直接取明细数据
    order_release_map.put("source_location_name",line.source_location_name);  //始发地
    order_release_map.put("source_location_description",line.source_location_detail);  //始发地详细地址
    order_release_map.put("source_location_contact",line.source_location_contact);  //始发地联系人
    order_release_map.put("source_location_contact_phone",line.source_location_contact_phone);  //始发地联系电话

    order_release_map.put("dest_location_id",line.dest_location_id);//id
    order_release_map.put("dest_location_name",line.dest_location_name);  //目的地
    order_release_map.put("dest_location_description",line.dest_location_detail);  //目的地详细地址
    order_release_map.put("dest_location_contact",line.dest_location_contact);  //目的地联系人
    order_release_map.put("dest_location_contact_phone",line.dest_location_contact_phone);  //目的地地联系电话
    order_release_map.put("log_work_group",head.log_work_group);  //物流工作组
    order_release_map.put("execute_bu",head.execute_bu);  //bu
    order_release_map.put("data_source",head.data_source);  //来源
    order_release_map.put("or_generate_source","bpm");  //运输订单生成来源
    $.queryService.insert("tm_order_release",order_release_map);
    return order_no;
}
//发货通知生成运输订单明细
common.bpmCreateOrderReleaseLine = function($,linesData,order_no,order_type,customer,shipping_advice_line_length,is_inner) {
    var map = common.hashMap(); //记录汇总信息
    var acset_check_map = common.hashMap();  //库区基础数据
    var acset_list=$.queryService.select("md_clearing_company_query").findAll("code")//账套基础数据
    if(acset_list.length){
        acset_list.forEach(function (ac) {
            acset_check_map.put(ac.code,"1")
        })
    }
    var total_power_count = 0;
    var total_qty_count = 0;
    //定义总重量总体积和存放基础订单明细的产品list
    var type_list=common.arrayList()
    var total_free_qty_count = 0;  //总免费片数
    var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
    for (var i = 0; i < linesData.length; i++) {
        total_power_count = total_power_count + linesData[i].power; //累加功率？累加总功率
        total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量
        //校验贸易条款、结算公司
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
        order_release_line_map.put("order_no",order_no); //运输订单号
        order_release_line_map.put("shipping_advice_id",linesData[i].shipping_advice_id); //发货通知ID
        order_release_line_map.put("shipping_advice_refer_id",linesData[i].shipping_advice_line_no); //发货通知行号
        order_release_line_map.put("shipping_advice_no",linesData[i].shipping_advice_no); //发货通知单号
        order_release_line_map.put("shipping_advice_line_id",linesData[i].id); //发货通知明细id
        order_release_line_map.put("shipping_advice_line_no",linesData[i].shipping_advice_line_no); //发货通知明细行号
        order_release_line_map.put("weight",linesData[i].weight) //重量
        order_release_line_map.put("execute_bu",linesData[i].execute_bu)

        order_release_line_map.put("lot_no",linesData[i].lot_no) //Lot No.
        order_release_line_map.put("product_id",linesData[i].product_id)
        order_release_line_map.put("product_name",linesData[i].product_name)
        order_release_line_map.put("product_type",linesData[i].product_type)
        order_release_line_map.put("product_code",linesData[i].product_code)
        order_release_line_map.put("power",linesData[i].power)  //功率
        order_release_line_map.put("qty",linesData[i].unreleased_qty)  //Qty

        total_free_qty_count = total_free_qty_count + parseInt(common.isNullOrEmpty(linesData[i].free_qty)?0:linesData[i].free_qty);
        order_release_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
        order_release_line_map.put("is_free_qty",'1')  //is_free_qty
        order_release_line_map.put("pallets",linesData[i].unreleased_pallets)  //托盘数-发放托盘数
        order_release_line_map.put("length",linesData[i].length)  //长
        order_release_line_map.put("width",linesData[i].width)  //托宽
        order_release_line_map.put("height",linesData[i].height)  //高
        order_release_line_map.put("volume_per_pallet",linesData[i].volume)  //体积
        order_release_line_map.put("weight_per_pallet",linesData[i].gross_weight)  //重量


        // 始发地、目的地、始发港(发放后手动填写)、目的港
        order_release_line_map.put("source_location_id",linesData[i].source_location_id)  //始发地id
        // 库区id是否存在，存在则记录地点信息，并发放至基础订单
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
                order_release_line_map.put("source_location_name",location_map[linesData[i].source_location_id].name);  //发货地名称
            }
        }
        // 如果目的地不存在，则匹配
        logmsg("========dest_location_id是否为空======" + common.isNullOrEmpty(linesData[i].dest_location_id));
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].dest_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].dest_location_id] = location_check_list[0];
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
    //根据基础订单明细的产品获取总重量和总体积
    var weight_volume_map=common.bpm_shipping_advice_get_total_weight_and_volume($,type_list)
    map.put("total_power_count",total_power_count);
    map.put("total_qty_count",total_qty_count);
    map.put("total_free_qty_count",total_free_qty_count);
    // map.put("exw_code",exw_code);
    map.put("total_weight",weight_volume_map.total_weight);
    map.put("total_volume",weight_volume_map.total_volume);
    return map;
}
//发货通知-取消发放
actions.bpmSaReleaseCancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====取消发放开始=====" + rows);
    var sd_no_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        sd_no_list.add(rows[i].shipping_advice_no)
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
        var ob_no_list=$.queryService.select("tm_order_base_line_with_ob").in("shipping_advice_no",sd_no_list).notIn("ob__status",status_list).findAll("ob__order_base_no")
        if (ob_no_list.size() > 0) {
            throw "基础订单:"+ob_no_list[0].ob__order_base_no+"不是[新建]或[取消发放]状态，不能取消发放"
        }
    }else{
        var or_no_list=$.queryService.select("tm_order_release").in("shipping_advice_no",sd_no_list).ne("confirm_status","NEW").findAll("order_no")
        if (or_no_list.size() > 0) {
            throw "运输订单:"+or_no_list[0].order_no+"不是[新建]状态，不能取消发放"
        }
    }


    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        logger.info("rows[i]=========="+common.toJson(rows[i]))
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
        var sdl_list=$.queryService.select("tm_bpm_shipping_advice_line").eq("shipping_advice_no",row.shipping_advice_no).findAll()
        var headTotle=0;
        if(row.order_type.indexOf("国内")>=0){
            is_oversea=false
        }else{
            is_oversea=true
        }
        sdl_list.forEach(function (item){
            //获取原运输订单数据（一对多的情况）
            var totle=0;
            if(is_oversea){
                var oreBaseList=$.queryService.select("tm_order_base_line").eq("shipping_advice_line_no",item.shipping_advice_line_no).findAll()
                oreBaseList.forEach(function (orl){
                    totle+=orl.qty;
                })
            }else{
                var orLineList=$.queryService.select("tm_order_release_line").eq("shipping_advice_line_no",item.shipping_advice_line_no).findAll()
                orLineList.forEach(function (orl){
                    totle+=orl.qty;
                })
            }
            var qtys = item.unreleased_qty+totle;
            item.put("released_qty",0)
            item.put("unreleased_qty",qtys);//如按数量发放=未放发完数量+已发放数量
            item.put("released_pallets",0)
            item.put("unreleased_pallets",item.pallets)
            headTotle+=qtys;
        })
        logmsg("===更新前的发货通知明细list为"+common.toJson(sdl_list))
        $.queryService.batchUpdate("tm_bpm_shipping_advice_line", sdl_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")

        // 3、删除基础订单及明细
        if(is_oversea){
            $.queryService.delete("tm_order_base").eq("shipping_advice_id",row.id).execute();
            $.queryService.delete("tm_order_base_line").eq("shipping_advice_no",row.shipping_advice_no).execute();
        }else{
            $.queryService.delete("tm_order_release").eq("shipping_advice_id",row.id).execute();
            $.queryService.delete("tm_order_release_line").eq("shipping_advice_no",row.shipping_advice_no).execute();
        }
        logger.info("headTotle=========="+headTotle)
        // 4、回调发货通知头状态及发放总数量
        row.put("released_qty",0)
        row.put("unreleased_qty",headTotle)
        row.put("status","release_cancel")
        $.queryService.update("tm_bpm_shipping_advice",row,"released_qty","unreleased_qty","status")
    }
    // 6、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseCancel.back_success");

}

//发货通知-关闭
actions.tm_close_bpm_shipping_advice = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====bpm发货通知关闭单子=====" + common.toJson(rows));
    var close_reason=request.body.aux.close_reason
    if(common.isNullOrEmpty(close_reason)){
        throw '关闭原因不能为空'
    }
    rows.forEach(function (row){
        row.close_reason=close_reason
        row.status='close'
    })
    $.queryService.batchUpdate("tm_bpm_shipping_advice", rows,"close_reason","status")
    // 6、返回信息
    response.code = "none";
    response.message ='关闭完成'
}


//发货通知-按托盘发放
actions.bpmSaReleaseToObByPallets = function($,namespace, request, response) {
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
        var linesDataOther = $.queryService.select("tm_bpm_shipping_advice_line_query").in("shipping_advice_id",sd_gid_list).notIn("id",sdl_gid_list).gt("unreleased_qty",0).findAll();
        if (linesDataOther.length > 0) {
            linesData.addAll(linesDataOther);
        }
    }
    // 1、校验是否勾选发货通知明细
    if (bpmListIsNullOrEmpty(linesData)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.no_sp_line")
    }
    // 2、循环校验勾选的数据是否填写发放数量等
    for (var i = 0; i < linesData.length; i++) {

        var args=[linesData[i].shipping_advice_line_no]
        // 2.1、校验是否填写发放数量
        if (bpmStrIsNullOrEmpty(linesData[i].unreleased_pallets)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.no_released_pallets",args,'默认内容')
        }else if (linesData[i].unreleased_pallets < 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.greater_zero_pallets",args,'默认内容')
        }
        // 2.2、校验发货数量是否小于等于未发放数量
        var total_released_pallets = parseInt(linesData[i].unreleased_pallets.toString()) + (bpmStrIsNullOrEmpty(linesData[i].released_pallets) ? 0 : linesData[i].released_pallets);
        if (total_released_pallets > linesData[i].pallets) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByQty.not_greater_unreleased_pallets",args,'默认内容')
        }else {
            // 更新已发放数量
            var last_unreleased_pallets = linesData[i].pallets - total_released_pallets;
            var update = $.queryService.createUpdate("tm_bpm_shipping_advice_line").eq("id",linesData[i].id).set("released_pallets",total_released_pallets).set("unreleased_pallets",last_unreleased_pallets);
            var unreleasedQty = linesData[i].qty - (common.isNullOrEmpty(linesData[i].released_qty) ? 0 : linesData[i].released_qty)
            logmsg("======unreleasedQty===111111111===" + unreleasedQty);
            logmsg("======linesData[i].unreleased_qty===111111111===" + linesData[i].unreleased_qty);
            if (!common.isNullOrEmpty(unreleasedQty) && unreleasedQty > 0) {
              linesData[i].unreleased_qty = unreleasedQty;
            }
            logmsg("======linesData[i].unreleased_qty===222222222===" + linesData[i].unreleased_qty);
            var qtyPerPallet = linesData[i].qty_per_pallet;
            logmsg("======qtyPerPallet===111111111===" + qtyPerPallet);
            if (!common.isNullOrEmpty(linesData[i].pallets) && !common.isNullOrEmpty(linesData[i].qty) && (common.isNullOrEmpty(qtyPerPallet) || qtyPerPallet <= 0) && linesData[i].pallets > 0 && linesData[i].qty > 0) {
              qtyPerPallet = Math.ceil(parseInt(linesData[i].qty.toString())/parseInt(linesData[i].pallets.toString())) //倍数-向上取整
            }
            logmsg("======qtyPerPallet===222222222===" + qtyPerPallet);
            if ( !_isNullOrEmpty(linesData[i].unreleased_qty) && !_isNullOrEmpty(qtyPerPallet) && linesData[i].unreleased_qty>0 && qtyPerPallet>0) {
                // 23-02-21 gaoyang 每托片数/托数/未发放托盘数不为空且大于0
                var multiple = parseInt(linesData[i].unreleased_pallets.toString())*parseInt(qtyPerPallet.toString())//获取未发放数量
                if (multiple >= linesData[i].unreleased_qty) {
                    // 若算出的托数，大于等于未发放托数，则托数全部发放
                    update.set("unreleased_qty",0).set("released_qty",linesData[i].qty);
                }else {
                    // 若算出的托数，小于未发放托数，则按倍数发放托数
                    update.set("unreleased_qty",linesData[i].unreleased_qty-multiple).set("released_qty",linesData[i].released_qty+multiple);
                    linesData[i].unreleased_qty = multiple;
                }
            }else{
                update.set("unreleased_qty",0).set("released_qty",linesData[i].qty);
            }
            update.update();
        }
    }

    if (is_oversea){
        //国际发货通知生成基础订单
        // 3、构造基础订单头
        var order_base_no = common.bpmCreateOrderBase($,rows[0],linesData[0]);
        // 4、构造基础订单明细
        var total_map = common.bpmCreateOrderBaseLine($,linesData,order_base_no,rows[0]);
        // 5、更新基础订单头的总功率和总片数
        var total_mw = bpmStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else{
        //国内发货通知直接生成运输订单
        // 3、生成运输订单头
        var order_no = common.bpmCreateOrderRelease($,rows[0],linesData[0]);
        // 4、生成运输订单明细
        var total_map = common.bpmCreateOrderReleaseLine($,linesData,order_no,rows[0].order_type,rows[0].customer);
        // 5、更新运输订单头的总功率和总片数
        var total_mw = bpmStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
    }
    // 6、更新发货通知未发放数量及状态
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var qty_list=$.queryService.select("tm_bpm_shipping_advice_line_query").eq("shipping_advice_no",row.shipping_advice_no).findAll("released_qty","unreleased_qty","qty")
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
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").update();
        }else if (unreleased_sum.toString() == qty_sum.toString()) {
            //未发放
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",0).set("unreleased_qty",unreleased_sum).set("status","new").update();
        }else {
            //部分发放
            $.queryService.createUpdate("tm_bpm_shipping_advice").eq("id",row.id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").update();
        }
    }
    // 7、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.bpmSaReleaseToObByLot.released_success")
}


//VPM发货通知-按车次发放-打开panel
actions.bpmSaInlandReleaseToOrByModel = function($,namespace, request, response) {
  logmsg("=====bpmSaInlandReleaseToOrByModel=========start=========")
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=====bpmSaInlandReleaseToOrByModel=====rows=============" + rows)
  logmsg("=====bpmSaInlandReleaseToOrByModel=====aux=============" + aux)

  if (common.isNullOrEmpty(rows) || rows.length <= 0) {
    throw '请勾选发货通知发放'
  }else {
    if (common.isNullOrEmpty(rows[0].order_type)) {
      throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
    }
    if (rows[0].order_type.indexOf("国内") < 0) {
      // 海外操作
      throw '仅国内业务可使用[按车次发放]功能'
    }
  }

  if (common.isNullOrEmpty(equipment_group) || common.isNullOrEmpty(equipment_id)) {
    throw '车型不能为空'
  }else if (common.isNullOrEmpty(pallets) || pallets == 0) {
    throw '托盘数未维护或未填写'
  }else if (pallets < 0) {
    throw '托盘数不能小于0'
  }

  var bpmSpNoList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    bpmSpNoList.add(rows[i].shipping_advice_no);
  }
  var linesData = $.queryService.select("tm_bpm_shipping_advice_line").in("shipping_advice_no", bpmSpNoList).gt("unreleased_qty", 0).gt("unreleased_pallets", 0).findAll();
  if (common.isNullOrEmpty(linesData) || linesData.length <= 0) {
    throw '勾选的发货通知中没有可以按车次发放的明细数据'
  }

  for (var i = 0; i < linesData.length; i++) {
    var qtyPerPallet = linesData[i].qty_per_pallet;
    logmsg("======qtyPerPallet===111111111===" + qtyPerPallet);
    if (!common.isNullOrEmpty(linesData[i].pallets) && !common.isNullOrEmpty(linesData[i].qty) && (common.isNullOrEmpty(qtyPerPallet) || qtyPerPallet <= 0) && linesData[i].pallets > 0 && linesData[i].qty > 0) {
      qtyPerPallet = Math.ceil(parseInt(linesData[i].qty.toString())/parseInt(linesData[i].pallets.toString())) //倍数-向上取整
    }

    linesData[i].put("qty_per_pallet2", qtyPerPallet);
  }


  var linesDataMap = common.bpmReleasesplitLinesDataByPallet1(pallets,linesData);
  logmsg("=====linesDataMap===" + linesDataMap)
  spInlandReleaseToOrByModel($,rows[0],linesDataMap,equipment_id,equipment_group);
  logmsg("=====bpmSaInlandReleaseToOrByModel==========end==========")
}

common.bpmReleasesplitLinesDataByPallet1=function(pallets,linesData){
  logmsg("==========bpmReleasesplitLinesDataByPallet1====start====")
  var linesDataMap = common.hashMap(); //切割后map
  var linesDataSplitListA = common.arrayList();  //切割后list-数量均为标准托盘
  var linesDataSplitListB = common.arrayList();  //切割后list-数量均小于标准托盘-组合

  var surplusLinesData = common.arrayList();  //原始托盘数小于标准托盘数的明细数据
  var surplusLinesData2 = common.arrayList();  //内部分组后所有托盘数小于标准托盘数的明细数据

  // 1、循环需要发放的明细数据，优先单条明细行生成整车
  var lines_data = common.arrayList();
  for (var i = 0; i < linesData.length; i++) {
    lines_data.add(linesData[i]);
  }
  for (var i = 0; i < lines_data.length; i++) {
    if (lines_data[i].unreleased_pallets == pallets_number) {
      //能直接整车处理
      linesDataSplitListA.add(lines_data[i]);
    }else if (lines_data[i].unreleased_pallets < pallets_number) {
      //未发放托盘数低于标准托盘数，则记录，后续拼车处理
      surplusLinesData.add(lines_data[i]);
    }else {
      //未发放托盘数高于标准托盘数，则先安排车，有剩余托盘数的，后续拼车处理
      while (lines_data[i].unreleased_pallets > pallets_number) {
        var line_split = common.hashMap();
        for (var key in lines_data[i]) {
          line_split.put(key,lines_data[i].get(key))
        }
        line_split.unreleased_pallets = pallets_number;
        line_split.unreleased_qty = pallets_number*line_split.qty_per_pallet;
        logmsg("==========lines_data[i].====1=====" + lines_data[i])
        logmsg("==========line_split=========" + line_split)
        linesDataSplitListA.add(line_split);
        lines_data[i].unreleased_pallets = lines_data[i].unreleased_pallets - pallets_number;
        lines_data[i].unreleased_qty = lines_data[i].unreleased_qty - pallets_number*line_split.qty_per_pallet;
        logmsg("==========lines_data[i].====2=====" + lines_data[i])
      }
      if (lines_data[i].unreleased_pallets > 0) {
        surplusLinesData.add(lines_data[i]);
      }
    }
  }
  logmsg("==========linesDataSplitListA====1====" + linesDataSplitListA);
  logmsg("==========linesDataSplitListB====1====" + linesDataSplitListB);
  logmsg("==========surplusLinesData========" + surplusLinesData);

  logmsg("==========bpmReleasesplitLinesDataByPallet1=====end=====")
}
// 发货通知-按车次发放-根据装车方式处理
/*
  1、将能单独成车的行数据进行处理；
  2、未能单独成车的行数据按装车方式分组，分组内优先拼车
  3、分组拼车后，仍有分组整体未能成车，则集体拼车
*/
common.splReleasesplitLinesDataByPallet1 = function(pallets_number,linesData,type_of_release_by_mode) {
  // 2、将剩余未能单独成车的数据按装车方式分组，并各自分组从大到小排序并拼车
  // 2.1、按装车方式分组
  if (surplusLinesData.length > 0) {
    var map_by_wh_or_cg = common.hashMap();
    for (var i = 0; i < surplusLinesData.length; i++) {
      var mapKey = surplusLinesData[i].reservoir_area;
      if (type_of_release_by_mode == 'byCurrentGrading') {
        mapKey = surplusLinesData[i].current_grading;
      }
      if (!map_by_wh_or_cg.get(mapKey)) {
        var map = common.hashMap();
        var list = common.arrayList();
        list.add(surplusLinesData[i])
        map.put("unreleased_pallets",surplusLinesData[i].unreleased_pallets);
        map.put("list",list);
        map_by_wh_or_cg.put(mapKey,map)
      }else {
        map_by_wh_or_cg.get(mapKey).list.add(surplusLinesData[i]);
        map_by_wh_or_cg.get(mapKey).unreleased_pallets = map_by_wh_or_cg.get(mapKey).unreleased_pallets + surplusLinesData[i].unreleased_pallets
      }
    }
    logmsg("==========map_by_wh_or_cg=====1===" + map_by_wh_or_cg);
    //2.2、按装车方式分组排序
    for (var key in map_by_wh_or_cg) {
      var surplusLinesData3 = common.arrayList();
      surplusLinesData3.addAll(map_by_wh_or_cg.get(key).list);
      sortDesc(surplusLinesData3);
      //2.3、按装车方式分组内数据自行拼车
      var last_line = common.arrayList(); //上一柜剩余未配载数量；
      for (var i = 0; i < surplusLinesData3.length; i++) {
        var line = surplusLinesData3[i];
        logmsg("========line.lot_no=========="+line.lot_no)
        if (surplusLinesData3[i].unreleased_pallets == pallets_number) {
          // 2.3.1、正好满车，则直接add进Alist--理论上不会进入本判断
          logmsg("========正好满车，则直接add进Alist--理论上不会进入本判断==========")
          linesDataSplitListA.add(line);
        }else if (surplusLinesData3[i].unreleased_pallets > pallets_number) {
          //2.3.2、大于，则优先补全上一车，剩余数量再优先满载，最后剩余数量进入下一柜
          logmsg("========不可能出现该情况，直接报错==========")
          throw '出错，请刷新后重试'
        }else {
          //2.3.3、小于，则检查是否有上一行遗留数据，有则拼车尝试，无则进入下一次循环
          if (last_line.length <= 0) {
            // 2.3.3.1、无上一行遗留数据，则直接add本条line
            last_line.add(line)
          }else {
            var sum_unreleased_pallets = 0;
            for (var j = 0; j < last_line.length; j++) {
              sum_unreleased_pallets = sum_unreleased_pallets + last_line[j].unreleased_pallets;
            }
            if ((sum_unreleased_pallets + line.unreleased_pallets) < pallets_number) {
              // 不能满载，add本条line进入下一次循环
              logmsg("========不能满载，add本条line进入下一次循环==========")
              last_line.add(line);
              continue;
            }else if ((sum_unreleased_pallets + line.unreleased_pallets) == pallets_number) {
              // 刚好满载，直接Blist.add本条及上一条柜
              logmsg("========刚好满载，直接Blist.add本条及上一条柜==========")
              var listb = common.arrayList();
              listb.add(line);
              for (var j = 0; j < last_line.length; j++) {
                listb.add(last_line[j]);
              }
              logmsg("======linesDataSplitListB====listb=====1===" + listb);
              linesDataSplitListB.add(listb)
              last_line.clear();
              continue;
            }else {
              //累加大于标准托盘数，则拼柜补全上一柜，剩余的托盘数由下一柜补齐
              var line_split = common.hashMap();
              for (var key in line) {
                line_split.put(key,line.get(key))
              }
              // logmsg("======line_split====listb=====2===" + line_split);
              // logmsg("======line====listb=====2===" + line);
              line_split.unreleased_pallets = (pallets_number - sum_unreleased_pallets);
              line_split.unreleased_qty = (pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet;
              line.unreleased_pallets = line.unreleased_pallets - (pallets_number - sum_unreleased_pallets);
              line.unreleased_qty = line.unreleased_qty - ((pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet);
              // logmsg("======line_split====listb=====33333===" + line_split);
              // logmsg("======line====listb=====33333===" + line);
              var listb = common.arrayList();
              listb.add(line_split);
              for (var j = 0; j < last_line.length; j++) {
                listb.add(last_line[j]);
              }
              logmsg("======linesDataSplitListB====listb=====2===" + listb);
              linesDataSplitListB.add(listb)
              last_line.clear();
              last_line.add(line);
            }
          }
        }
      }
      //2.4、单个装车方式分组拼车后，仍有数量，则记录，后续和其他分组进行拼车
      if (last_line.length > 0) {
        var map = common.hashMap();
        var last_unreleased_pallets = 0;
        for (var i = 0; i < last_line.length; i++) {
          last_unreleased_pallets = last_unreleased_pallets + last_line[i].unreleased_pallets;
        }
        map.put("unreleased_pallets",last_unreleased_pallets);
        map.put("list",last_line);
        surplusLinesData2.add(map);
      }
    }
  }

  //3、将剩余分组后，仍未能拼车的明细数据，进行混装拼车
  if (surplusLinesData2.length > 0) {
    var last_line = common.arrayList(); //上一分组剩余未配载托盘数；
    var last_unreleased_pallets = 0;
    for (var i = 0; i < surplusLinesData2.length; i++) {
      logmsg("============i=============" + i);
      logmsg("=====last_unreleased_pallets===-2-2-2====" + last_unreleased_pallets);
      var line = surplusLinesData2[i];
      //3.1、若没有上一分组剩余配载托盘数，则记录，进行下一步
      if (last_line.length <= 0) {
        logmsg("============last_line.length=====111========" + last_line.length);
        last_unreleased_pallets = line.unreleased_pallets;
        last_line.addAll(line.list);
      }else {
        //3.2、有上一分组剩余配载托盘数，则累加查看能否拼车，否则进行下一分组
        if (last_unreleased_pallets + line.unreleased_pallets < pallets_number) {
          //3.2.1、本次分组仍未能拼车，则记录待拼车情况，并进入下一个分组
          last_unreleased_pallets = last_unreleased_pallets + line.unreleased_pallets;
          logmsg("=====last_unreleased_pallets===-1-1-1====" + last_unreleased_pallets);
          last_line.addAll(line.list);
        }else if (last_unreleased_pallets + line.unreleased_pallets == pallets_number) {
          //3.2.2、本次分组刚好拼成一车，则记录拼车情况，并清空待拼车记录
          var listb = common.arrayList();
          listb.addAll(line.list);
          for (var j = 0; j < last_line.length; j++) {
            listb.add(last_line[j]);
          }
          logmsg("======linesDataSplitListB====listb=====3===" + listb);
          linesDataSplitListB.add(listb)
          last_unreleased_pallets = 0;
          last_line.clear();
          continue;
        }else {
          //3.2.3、本次分组够拼一车，且有盈余，则拼车，并调整待拼车情况
          var lineList = line.list;
          sortDesc(lineList);//从大到小排序
          var flag = false;
          logmsg("=====lineList=======" + lineList);
          logmsg("=====last_unreleased_pallets===000====" + last_unreleased_pallets);
          for (var j = lineList.length-1; j >= 0; j--) {
            logmsg("=====j=======" + j);
            logmsg("=====lineList[j]=======" + lineList[j]);
            logmsg("=====last_unreleased_pallets===111====" + last_unreleased_pallets);
            //从小到大循环
            if (flag) {
              logmsg("=====last_unreleased_pallets===222====" + last_unreleased_pallets);
              last_unreleased_pallets = last_unreleased_pallets + lineList[j].unreleased_pallets
              last_line.add(lineList[j]);
              flag = false;
            }else {
              if (lineList[j].unreleased_pallets + last_unreleased_pallets < pallets_number) {
                //本行循环累加后小于标准托盘数，则继续循环
                last_line.add(lineList[j]);
                last_unreleased_pallets = last_unreleased_pallets + lineList[j].unreleased_pallets;
                logmsg("=====last_unreleased_pallets===333====" + last_unreleased_pallets);
                flag = false;
              }else if (lineList[j].unreleased_pallets + last_unreleased_pallets == pallets_number) {
                //本行循环刚好拼成一车
                var listb = common.arrayList();
                listb.addAll(last_line);
                listb.add(lineList[j]);
                logmsg("======linesDataSplitListB====listb=====4===" + listb);
                linesDataSplitListB.add(listb)
                last_unreleased_pallets = 0;
                last_line.clear();
                flag = true;
              }else {
                //本行循环够拼一车，且有盈余
                logmsg("=====last_unreleased_pallets===444====" + last_unreleased_pallets);
                var sum_unreleased_pallets = lineList[j].unreleased_pallets + last_unreleased_pallets;
                logmsg("=====sum_unreleased_pallets===444====" + sum_unreleased_pallets);
                var line_split = common.hashMap();
                for (var key in lineList[j]) {
                  line_split.put(key,lineList[j].get(key))
                }
                // line_split.unreleased_pallets = (sum_unreleased_pallets - pallets_number);
                // line_split.unreleased_qty = (sum_unreleased_pallets - pallets_number)*line_split.qty_per_pallet;
                // lineList[j].unreleased_pallets = lineList[j].unreleased_pallets - (sum_unreleased_pallets - pallets_number);
                // lineList[j].unreleased_qty = lineList[j].unreleased_qty - ((sum_unreleased_pallets - pallets_number)*line_split.qty_per_pallet);

                // logmsg("======line_split====listb=====2222===" + line_split);
                // logmsg("======lineList[j].get(unreleased_pallets)====listb=====2222===" + lineList[j].get("unreleased_pallets"));
                // logmsg("======lineList[j].get(unreleased_qty)====listb=====2222===" + lineList[j].get("unreleased_qty"));
                line_split.unreleased_pallets = lineList[j].unreleased_pallets - (sum_unreleased_pallets - pallets_number);
                line_split.unreleased_qty = (lineList[j].unreleased_pallets - (sum_unreleased_pallets - pallets_number))*line_split.qty_per_pallet;
                lineList[j].unreleased_pallets = sum_unreleased_pallets - pallets_number;
                lineList[j].unreleased_qty = lineList[j].unreleased_qty - line_split.unreleased_qty;
                // line.unreleased_qty = line.unreleased_qty - ((pallets_number - sum_unreleased_pallets)*line_split.qty_per_pallet);
                // logmsg("======line_split====listb=====33333333333===" + line_split);
                // logmsg("======lineList[j].get(unreleased_pallets)====listb=====33333333333===" + lineList[j].get("unreleased_pallets"));
                // logmsg("======lineList[j].get(unreleased_qty)====listb=====33333333333===" + lineList[j].get("unreleased_qty"));
                var listb = common.arrayList();
                listb.add(line_split);
                for (var jj = 0; jj < last_line.length; jj++) {
                  listb.add(last_line[jj]);
                }
                logmsg("======linesDataSplitListB====listb=====5===" + listb);
                linesDataSplitListB.add(listb)
                last_line.clear();
                last_unreleased_pallets = lineList[j].unreleased_pallets
                logmsg("=====last_unreleased_pallets===555====" + last_unreleased_pallets);
                last_line.add(lineList[j]);
                flag = false;
              }
            }
          }
        }
      }
    }
    //3.3、所有循环结束，仍有未满一车的数据，则拼成一车
    if (last_line.length > 0) {
      //剩余有未能满载的数据，则拼成一车
      var listb = common.arrayList();
      for (var j = 0; j < last_line.length; j++) {
        listb.add(last_line[j]);
      }
      logmsg("======linesDataSplitListB====listb=====6===" + listb);
      linesDataSplitListB.add(listb)
      last_line.clear();
    }
  }

  // 返回分割好的明细数据
  logmsg("==========linesDataSplitListA====2====" + linesDataSplitListA);
  logmsg("==========linesDataSplitListB====2====" + linesDataSplitListB);
  linesDataMap.put("linesDataSplitListA",linesDataSplitListA);
  linesDataMap.put("linesDataSplitListB",linesDataSplitListB);
  return linesDataMap;
}

// 鸡尾酒排序算法for发货通知明细
function sort(arr) {
  var length = arr.length;
  // 记录右侧最后一次交换位置
  var lastRightExchangeIndex = 0;
  // 记录左侧最后一次交换位置
  var lastLeftExchangeIndex = 0;
  // 无序数列的右边界，每次比较只需要比到这里为止
  var rightSortBorder = length - 1;
  // 无序数列的左边界，每次比较只需要比到这里为止
  var leftSortBorder = 0;

  for (var i = 0; i < length / 2; i++) {
    var isSorted = true;
    for (var j = i; j < rightSortBorder; j++) {
      if (arr[j].unreleased_pallets > arr[j + 1].unreleased_pallets) {
        // [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j+1];
        arr[j+1] = middle
        isSorted = false;
        lastRightExchangeIndex = j;
      }
    }
    rightSortBorder = lastRightExchangeIndex;
    if (isSorted) {
      break;
    }
    for (var j = length - i - 1; j > leftSortBorder; j--) {
      if (arr[j - 1].unreleased_pallets > arr[j].unreleased_pallets) {
        // [arr[j], arr[j - 1]] = [arr[j - 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j-1];
        arr[j-1] = middle
        isSorted = false;
        lastLeftExchangeIndex = j;
      }
    }
    leftSortBorder = lastLeftExchangeIndex;
    if (isSorted) {
      break;
    }
  }
}

/*
if-listlength == 1，则add，break；
if-listlength > 1,
	if
	首+尾 > num 则 add尾，remove
	elseif
	首+尾 == num，则add首尾，remove
	else
	首+尾 < num，则
		if-list.length > 3
			if-尾+尾2 > num, add首尾，remove
			elseif-尾+尾2 = num, add尾+尾2，remove
			else-尾+尾2 < num
				if-首+尾+尾2 > num，add尾+尾2，remove
				elseif-首+尾+尾2 == num，add首+尾+尾2，remove
				else-首+尾+尾2 < num，add首+尾+尾2，remove
		else-listlength = 2，则add首尾，remove
*/
// 鸡尾酒排序算法for发货通知明细-倒序
function sortDesc(arr) {
  var length = arr.length;
  // 记录右侧最后一次交换位置
  var lastRightExchangeIndex = 0;
  // 记录左侧最后一次交换位置
  var lastLeftExchangeIndex = 0;
  // 无序数列的右边界，每次比较只需要比到这里为止
  var rightSortBorder = length - 1;
  // 无序数列的左边界，每次比较只需要比到这里为止
  var leftSortBorder = 0;

  for (var i = 0; i < length / 2; i++) {
    var isSorted = true;
    for (var j = i; j < rightSortBorder; j++) {
      if (arr[j].unreleased_pallets < arr[j + 1].unreleased_pallets) {
        // [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j+1];
        arr[j+1] = middle
        isSorted = false;
        lastRightExchangeIndex = j;
      }
    }
    rightSortBorder = lastRightExchangeIndex;
    if (isSorted) {
      break;
    }
    for (var j = length - i - 1; j > leftSortBorder; j--) {
      if (arr[j - 1].unreleased_pallets < arr[j].unreleased_pallets) {
        // [arr[j], arr[j - 1]] = [arr[j - 1], arr[j]];
        var middle = arr[j];
        arr[j] = arr[j-1];
        arr[j-1] = middle
        isSorted = false;
        lastLeftExchangeIndex = j;
      }
    }
    leftSortBorder = lastLeftExchangeIndex;
    if (isSorted) {
      break;
    }
  }
}

// 发货通知-按车次发放-国内
function spInlandReleaseToOrByModel($,row,linesDataMap,equipment_id,equipment) {
  logmsg("==========spInlandReleaseToOrByModel========")
  var linesDataSplitListA = linesDataMap.linesDataSplitListA; //分别发放
  var linesDataSplitListB = linesDataMap.linesDataSplitListB; //合并发放
  logmsg("==========linesDataSplitListA========" + linesDataSplitListA);
  logmsg("==========linesDataSplitListB========" + linesDataSplitListB);
  logmsg("==========linesDataSplitListA.length========" + linesDataSplitListA.length);
  logmsg("==========linesDataSplitListB.length========" + linesDataSplitListB.length);

  if (linesDataSplitListA.length > 0) {
    for (var i = 0; i < linesDataSplitListA.length; i++) {
      var list = common.arrayList();
      list.add(linesDataSplitListA[i])
      // 生成运输订单头
      var order_no = scpCreateOrderRelease($,row,list[0],equipment_id,equipment);
      // 生成运输订单明细
      var total_map = common.scpCreateOrderReleaseLine($,list,order_no,row.order_type,row.customer);
      // 更新运输订单头的总功率和总片数
      var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
      $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("pallets",total_map.totle_pallets).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).set("shipping_advice_refer_id",total_map.shipping_advice_refer_id).set("pi_no",total_map.pi_no).update();
    }
  }

  if (linesDataSplitListB.length > 0) {
    for (var i = 0; i < linesDataSplitListB.length; i++) {
      var list = linesDataSplitListB[i];
      // 生成运输订单头
      var order_no = scpCreateOrderRelease($,row,list[0],equipment_id,equipment);
      // 生成运输订单明细
      var total_map = common.scpCreateOrderReleaseLine($,list,order_no,row.order_type,row.customer);
      // 更新运输订单头的总功率和总片数
      var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
      $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("pallets",total_map.totle_pallets).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).set("shipping_advice_refer_id",total_map.shipping_advice_refer_id).set("pi_no",total_map.pi_no).update();
    }
  }
}
