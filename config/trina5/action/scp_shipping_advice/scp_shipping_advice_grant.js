function logmsg(msg) {
    common.getLogger("**********scp_shipping_advice_grant.js**********").info(msg);
}
//发货通知-按通知发放
actions.scpSaReleaseToObByLot = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====发货通知-按通知发放开始=====");
    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var args=[row.shipping_advice_refer_id]
        // 2、查询对应发货通知明细
        var linesData = $.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_id",row.id).gt("unreleased_qty",0).ne("scp_deleted","Y").findAll();
        if (linesData.size() > 0) {
            // 23-02-09 gaoyang 同一发货通知内有不同贸易条款则不可按通知发放
            var check_term_count = 0;
            var check_term_map = common.hashMap();
            for (var j = 0; j < linesData.length; j++) {
                if (_isNullOrEmpty(check_term_map[linesData[j].inco_term])) {
                    check_term_map[linesData[j].inco_term] = 1;
                    check_term_count++;
                }
            }
            if (_isNullOrEmpty(row.order_type)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
            }
            var check_term_map_length = 0;
            for (var key in check_term_map) {
                check_term_map_length++;
            }
            if (row.order_type.indexOf('国际') >= 0) {
                if (check_term_map_length > 1 && _isNullOrEmpty(check_term_map.get("EXW"))) {
                    // 有多种贸易条款，且不包含EXW，则报错
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }else if (check_term_map_length > 2 && check_term_map.get("EXW") == 1) {
                    // 有EXW条款，但是超过2种贸易条款，则报错
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }else if (check_term_map_length == 1 && check_term_map.get("EXW") == 1) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.only_exw_inco_term", args, "默认内容");

                }
                // 3、生成基础订单头
                var order_base_no = scpCreateOrderBase($,row,linesData[0]);
                // 4、生成基础订单明细
                var total_map = common.scpCreateOrderBaseLine($,linesData,order_base_no,row.order_type,row.customer);
                // 5、更新基础订单头的总功率和总片数
                var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
            }else {
                //国内发货通知-直接生成运输订单
                if (check_term_map_length > 1) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.multi_inco_term", args, "默认内容");
                }
                // 3、生成运输订单头
                var order_no = scpCreateOrderRelease($,row,linesData[0]);
                // 4、生成运输订单明细
                var total_map = common.scpCreateOrderReleaseLine($,linesData,order_no,row.order_type,row.customer);
                // 5、更新运输订单头的总功率和总片数
                var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
                $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
            }

        }else {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.released", args, "默认内容");
        }
        // 5、更新发货通知未发放数量及状态
        $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("released_pallets",row.pallets).set("unreleased_pallets",0).set("status","released").set("is_scp_update","0").update();
        //更新发货通知明细
        var line_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("shipping_advice_id",row.id).findAll()
        var update_line_list=common.arrayList();
        line_list.forEach(function (line) {
           line.put("released_qty",line.qty)
           line.put("unreleased_qty",0)
           line.put("released_pallets",line.pallets)
           line.put("unreleased_pallets",0)
           if (row.order_type.indexOf('国际') >= 0) {
                if (line.inco_term!='EXW'){
                    update_line_list.add(line)
                }
           }else{
               update_line_list.add(line)
           }
        })
        if (update_line_list.length){
            $.queryService.batchUpdate("tm_scp_shipping_advice_line", update_line_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")
        }
    }

    // 6、返回信息
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.released_success", args, "默认内容");
}
//发货通知发放生成基础订单
function scpCreateOrderBase($,head,line) {
    var order_base_no = $.businessNumberService.generateByCode("order_base_no");
    var order_base_map = common.hashMap();
    order_base_map.put("order_base_no",order_base_no); //基础订单号
    order_base_map.put("delivery_plan_id",head.delivery_plan_id);
    order_base_map.put("shipping_advice_id",head.id); //发货通知ID

    order_base_map.put("order_type",head.order_type);  //订单类型
    order_base_map.put("rr_quarter",head.rr_quarter);  //销售确认季度
    order_base_map.put("channel",head.channel);  //销售类型
    order_base_map.put("create_date",head.create_date);  //创建日期
    order_base_map.put("region",head.region); //Region
    order_base_map.put("sales_area",head.sales_area); //销售区域
    order_base_map.put("customer",head.customer); //Customer 项目/客户
    order_base_map.put("customer_id",head.customer_id); //Customer 项目/客户
    order_base_map.put("pi_number",head.pi_number);  //GPI NO.
    order_base_map.put("opi_number",head.pi_number);  //OPI NO.
    order_base_map.put("inco_term",line.inco_term);  //贸易条款
    order_base_map.put("customer_inco_term",line.customer_inco_term);  //客户贸易条款
    order_base_map.put("plan_arrange_date",head.plan_arrange_date); //计划放货日期
    order_base_map.put("saler",head.saler);  //销售
    order_base_map.put("salesman_responsible_area",head.salesman_responsible_area);  //销售负责区域
    order_base_map.put("released_qty",0);  //已发放数量--0
    order_base_map.put("clearing_company",line.ac_set);  //账套
    order_base_map.put("terminal_customer",head.terminal_customer);  //最终客户
    order_base_map.put("arrange_date",head.arrange_date); //放货日期
    order_base_map.put("transport_mode",head.transport_mode); //运输方式
    order_base_map.put("business_type",head.business_type); //业务类型
    order_base_map.put("area_sub_no",head.area_sub_no); //区域细分
    order_base_map.put("release_batch",head.release_batch); //发货批次
    order_base_map.put("execute_bu",head.execute_bu); //执行bu
    order_base_map.put("ob_generate_source",'scp'); //基础订单生成来源
    if (line.inco_term != 'FCA') {
        order_base_map.put("port_of_dest_location_id",line.port_of_dest_location_id);  //到货港-目的港
        order_base_map.put("port_of_dest_location_name",line.port_of_dest_location_name);  //到货港-目的港
    }
    // 23-04-06 gaoyang 国内组件业务始发地使用明细始发地的城市
    if (head.order_type.indexOf('国内组件') >= 0) {
        // 始发地
        var source_list= $.queryService.select("md_location").eq("id",line.reservoir_area_id).findAll("city");
        if (source_list.size() > 0) {
            var city_list=$.queryService.select("md_city_query").eq("name",source_list[0].city).findAll("id")
            if (city_list.size()>0){
                order_base_map.put("source_location_id",city_list[0].id);  //库区城市-始发地
            }else{
                order_base_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
            }
        }else {
            order_base_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
        }
    }else {
        order_base_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
    }
    order_base_map.put("dest_location_id",line.dest_location_id);  //目的地
    order_base_map.put("max_model",line.max_model);  //车型-最大车型
    order_base_map.put("log_work_group",head.log_work_group);  //物流工作组
    order_base_map.put("execute_bu",head.execute_bu);  //bu
    order_base_map.put("data_source",head.data_source);  //bu
    $.queryService.insert("tm_order_base",order_base_map);
    return order_base_no;
}
//发货通知生成基础订单明细
common.scpCreateOrderBaseLine = function($,linesData,order_base_no,order_type,customer,shipping_advice_line_length,is_inner) {
    var map = common.hashMap(); //记录汇总信息
    var type_check_map = common.hashMap();  //产品类型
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
    // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
    var is_oversea = false;
    var exw_code = common.arrayList();  //用于记录exw的的发货通知明细行号；
    if (order_type == '国际料件' || order_type == '国际组件') {
        is_oversea = true;
    }
    var updateSdlList = common.arrayList(); //用于记录需要更新目的地的发货通知明细行号；
    var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
    for (var i = 0; i < linesData.length; i++) {
        // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
        if (is_oversea && (linesData[i].inco_term == 'EXW' || linesData[i].inco_term == 'exw')) {
            exw_code.add(linesData[i].shipping_advice_line_no);
            break;
        }
        total_power_count = total_power_count + linesData[i].power*linesData[i].unreleased_qty; //累加功率？累加总功率
        total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量

        //校验贸易条款、结算公司
        if (i > 0) {
            if (linesData[i].inco_term != linesData[0].inco_term) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.different_inco_term");
            }
        }
        if(common.isNullOrEmpty(shipping_advice_line_length)){
            var order_base_line_no = order_base_no + '-' + common.PrefixInteger((i+1),5);
        }else{
            var order_base_line_no = order_base_no + '-' + $.businessNumberService.generateByCode("order_base_line_no");
        }
        logmsg("===========传进来的长度为"+shipping_advice_line_length)
        logmsg("===========生成的order_base_line_no为"+order_base_line_no)
        /*构造基础订单明细数据*/
        var order_base_line_map = common.hashMap();
        order_base_line_map.put("order_base_line_no",order_base_line_no); //基础订单明细XID
        var ob=$.queryService.select("tm_order_base").eq("order_base_no",order_base_no).find();
        order_base_line_map.put("order_base_id",ob.id); //基础订单GID
        order_base_line_map.put("delivery_plan_id",linesData[i].delivery_plan_id); //发运计划ID
        order_base_line_map.put("shipping_advice_id",linesData[i].shipping_advice_id); //发货通知ID
        order_base_line_map.put("shipping_advice_line_id",linesData[i].id); //发货通知明细id

        order_base_line_map.put("ori_receiving_warehouse",linesData[i].ori_receiving_warehouse) //原始收货仓库
        order_base_line_map.put("out_so",linesData[i].out_so) //外部so
        order_base_line_map.put("out_so_line_no",linesData[i].out_so_line_no) //外部so行号
        order_base_line_map.put("so",linesData[i].so) //内部so
        order_base_line_map.put("so_line_no",linesData[i].so_line_no) //SO行号
        order_base_line_map.put("sales_path",linesData[i].sales_path) //销售路径/交易路径
        order_base_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id) //目的港
        order_base_line_map.put("port_of_dest_location_name",linesData[i].port_of_dest_location_name) //目的港名称
        order_base_line_map.put("inco_term",linesData[i].inco_term) //贸易条款
        order_base_line_map.put("customer_inco_term",linesData[i].customer_inco_term) //客户贸易条款
        order_base_line_map.put("acid",linesData[i].acid) //埃及海关要求
        order_base_line_map.put("fob",linesData[i].fob) //FOB代理
        order_base_line_map.put("required_delivery_date",linesData[i].required_delivery_date) //要求交货日期
        order_base_line_map.put("signatory",linesData[i].dest_contact_name) //签收人
        order_base_line_map.put("tel",linesData[i].dest_contact_tel) //联系方式
        order_base_line_map.put("max_model",linesData[i].max_model) //最大车型
        order_base_line_map.put("arrival_quantity",linesData[i].arrival_quantity) //每天到货量
        order_base_line_map.put("is_mixed",linesData[i].is_mixed) //能否混装
        order_base_line_map.put("reservoir_area",linesData[i].reservoir_area) //库区
        order_base_line_map.put("reservoir_area_id",linesData[i].reservoir_area_id) //库区id
        order_base_line_map.put("reservoir_area_code",linesData[i].reservoir_area_code) //库区code
        order_base_line_map.put("terminal_customer",linesData[i].terminal_customer);  //最终客户
        order_base_line_map.put("new_ac_set",linesData[i].ac_set) //账套
        order_base_line_map.put("supplier",linesData[i].supplier_name) //供应商
        order_base_line_map.put("sizes",linesData[i].sizes);  //尺寸
        order_base_line_map.put("weight",linesData[i].weight) //重量
        order_base_line_map.put("execute_bu",linesData[i].execute_bu)
        if (order_type == '国际料件' || order_type == '国际组件') {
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
        order_base_line_map.put("current_grading",linesData[i].current_grading) //电流分档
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

        //23-04-10 gaoyang 免费片数数据调整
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

        // 23-02-09 gaoyang 明细增加始发地、目的地、始发港(发放后手动填写)、目的港
        order_base_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id)  //目的港id--港口
        order_base_line_map.put("source_location_id",linesData[i].reservoir_area_id)  //始发地id--库区
        // 库区id是否存在，存在则记录地点信息，并发放至基础订单
        if (!_isNullOrEmpty(linesData[i].reservoir_area_id)) {
            if (_isNullOrEmpty(location_map[linesData[i].reservoir_area_id])) {
                var location_check_list = $.queryService.select("md_warehouse_area_query").eq("id",linesData[i].reservoir_area_id).eq("is_active","Y").findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].reservoir_area_id] = location_check_list[0];
                }
            }
            if(!common.isNullOrEmpty(location_map[linesData[i].reservoir_area_id])){
                order_base_line_map.put("source_contact_name",location_map[linesData[i].reservoir_area_id].contact__name);  //发货联系人
                order_base_line_map.put("source_contact_tel",location_map[linesData[i].reservoir_area_id].contact__phone);  //发货联系方式
                order_base_line_map.put("source_location_province",location_map[linesData[i].reservoir_area_id].province);  //发货省份
                order_base_line_map.put("source_location_city",location_map[linesData[i].reservoir_area_id].city);  //发货城市
                order_base_line_map.put("source_destination",location_map[linesData[i].reservoir_area_id].description);  //发货详细地址
            }
        }
        // 如果目的地不存在，则匹配
        if (_isNullOrEmpty(linesData[i].dest_location_id)) {

            var dest_location_return_map = common.get_dest_location_id($,linesData[i].dest_contact_name,linesData[i].dest_contact_tel,linesData[i].dest_location_detail,customer);
            order_base_line_map.put("dest_location_id",dest_location_return_map.id)  //目的地gid--目的地
            linesData[i].dest_location_id = dest_location_return_map.id;
            updateSdlList.add(linesData[i]);
        }
        logmsg("========linesData[i].dest_location_id======" + linesData[i].dest_location_id);
        logmsg("========dest_location_id是否为空======" + _isNullOrEmpty(linesData[i].dest_location_id));
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (_isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].dest_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].dest_location_id] = location_check_list[0];
                    // 若目的地失效，则更改为有效
                    if (location_check_list[0].is_active != '1') {
                        var args=[location_check_list[0].name]
                        throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.is_invalid", args, "默认内容");
                    }
                }else {
                    var args=[linesData[i].dest_location_id]
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.location_deleted", args, "默认内容");
                }
            }
            order_base_line_map.put("dest_contact_name",location_map[linesData[i].dest_location_id].contact__name);  //收货联系人
            order_base_line_map.put("dest_contact_tel",location_map[linesData[i].dest_location_id].contact__phone);  //收货联系方式
            order_base_line_map.put("dest_location_province",location_map[linesData[i].dest_location_id].province);  //收货省份
            order_base_line_map.put("dest_location_city",location_map[linesData[i].dest_location_id].city);  //收货城市
            order_base_line_map.put("dest_location_detail",location_map[linesData[i].dest_location_id].description);  //收货详细地址
        }

        order_base_line_map.put("total_w",linesData[i].power*linesData[i].unreleased_qty)  //Vol(W)
        logmsg("===========插入之前的line_map为"+order_base_line_map)
        $.queryService.insert("tm_order_base_line",order_base_line_map);
        logmsg("===========插入之后的line_map方法为"+order_base_line_map)
    }
    // 批量更新发货通知明细始发地gid
    if (updateSdlList.size() > 0) {
        $.queryService.batchUpdate("tm_scp_shipping_advice_line", updateSdlList,"dest_location_id")
    }
    //根据基础订单明细的产品获取总重量和总体积
    var weight_volume_map=common.scp_shipping_advice_get_total_weight_and_volume($,type_list)
    map.put("total_power_count",total_power_count);
    map.put("total_qty_count",total_qty_count);
    map.put("total_free_qty_count",total_free_qty_count);
    map.put("exw_code",exw_code);
    map.put("total_weight",weight_volume_map.total_weight);
    map.put("total_volume",weight_volume_map.total_volume);
    return map;
}
// 根据产品列表计算总重量和总体积
common.scp_shipping_advice_get_total_weight_and_volume = function($,type_list){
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
function scpStrIsNullOrEmpty(str) {
    if (str == null || str == 'null' || str == 0 || str == '' || str == '0' || str == undefined) {
        return true;
    }else {
        return false;
    }
}


//发货通知-按数量发放
actions.scpSaReleaseToObByQty = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var linesData = request.body.aux.linesData;
    var selectAll = request.body.aux.selectAll;


    var sd_gid_list = common.arrayList();
    var sdl_gid_list = common.arrayList();
    linesData.forEach(function (linedata) {
        if (linedata.scp_deleted=='Y'){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.scp_deleted", [linedata.shipping_advice_line_no], "默认内容");
        }

        // 230517 lwl 增加校验-明细产品为组件时没有柜号不能按数量发放
        var check_list=$.queryService.select("md_product").eq("name",linedata.product_name).findAll("cmbu")
        if (check_list.length<=0) {
            throw linedata.product_name+$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_goods")
        }
        if (check_list[0].cmbu=='1' && _isNullOrEmpty(linedata.lot_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_lot_no", [linedata.shipping_advice_line_no.substring(0,16)], "默认内容");
        }
        sdl_gid_list.add(linedata.id);
    })

    var exw_code = common.arrayList();
    var is_oversea = false;
    if (rows[0].order_type.indexOf('国际') >= 0) {
        is_oversea = true;
    }
    // 0、校验头信息
    for (var i = 0; i < rows.length; i++) {
        sd_gid_list.add(rows[i].id);
        if (_isNullOrEmpty(rows[i].order_type)) {
            var args=[rows[i].shipping_advice_refer_id]
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.order_type_not_null", args, "默认内容");
        }
        if (i > 0) {
            if (rows[0].order_type != rows[i].order_type) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.different_order_type")
            }
        }
    }

    if (selectAll) {
        //把页面上没展示的明细也放进来
        var linesDataOther = $.queryService.select("tm_scp_shipping_advice_line_query").in("shipping_advice_id",sd_gid_list).notIn("id",sdl_gid_list).gt("unreleased_qty",0).findAll();
        if (linesDataOther.length > 0) {
            linesData.addAll(linesDataOther);
        }
    }
    // 1、校验是否勾选发货通知明细
    if (scpListIsNullOrEmpty(linesData)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_sp_line")
    }
    // 2、循环校验勾选的数据是否填写发放数量等
    for (var i = 0; i < linesData.length; i++) {
        if (is_oversea && (linesData[i].inco_term == 'EXW' || linesData[i].inco_term == 'exw')) {
            exw_code.add(linesData[i].shipping_advice_line_no);
            continue;
        }
        var args=[linesData[i].shipping_advice_line_no]
        // 2.1、校验是否填写发放数量
        if (scpStrIsNullOrEmpty(linesData[i].unreleased_qty)) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_released_qty",args,'默认内容')
        }else if (linesData[i].unreleased_qty < 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.greater_zero",args,'默认内容')
        }
        // 2.2、校验发货数量是否小于等于未发放数量
        var total_released_qty = parseInt(linesData[i].unreleased_qty.toString()) + (scpStrIsNullOrEmpty(linesData[i].released_qty) ? 0 : linesData[i].released_qty);
        if (total_released_qty > linesData[i].qty) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.not_greater_unreleased_qty",args,'默认内容')
        }else {
            // 更新已发放数量
            var last_unreleased_qty = linesData[i].qty - total_released_qty;
            var update = $.queryService.createUpdate("tm_scp_shipping_advice_line").eq("id",linesData[i].id).set("released_qty",total_released_qty).set("unreleased_qty",last_unreleased_qty);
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
        // 2.3、校验勾选的数据是否来自于同一个发货计划
        if (i > 0) {
            if (linesData[0].inco_term != linesData[i].inco_term ){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_different_inco_spl")
            }
            if (rows[0].order_type == '国际料件' || rows[0].order_type == '国际组件') {
                if (linesData[0].port_of_dest_location_name != linesData[i].port_of_dest_location_name) {
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_different_des_port")
                }
            }
        }
    }
    if (exw_code.size() == linesData.size()) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.exw_not_grant")
    }
    if (is_oversea){
        //国际发货通知生成基础订单
        // 3、构造基础订单头
        var order_base_no = scpCreateOrderBase($,rows[0],linesData[0]);
        // 4、构造基础订单明细
        var total_map = common.scpCreateOrderBaseLine($,linesData,order_base_no,rows[0].order_type,rows[0].customer);
        // 5、更新基础订单头的总功率和总片数
        var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else{
        //国内发货通知直接生成运输订单
        // 3、生成运输订单头
        var order_no = scpCreateOrderRelease($,rows[0],linesData[0]);
        // 4、生成运输订单明细
        var total_map = common.scpCreateOrderReleaseLine($,linesData,order_no,rows[0].order_type,rows[0].customer);
        // 5、更新运输订单头的总功率和总片数
        var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).update();
    }
    // 6、更新发货通知未发放数量及状态
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        var qty_list=$.queryService.select("tm_scp_shipping_advice_line_query").eq("shipping_advice_id",row.id).findAll("released_qty","unreleased_qty","qty")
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
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",row.id).set("released_qty",row.qty).set("unreleased_qty",0).set("status","released").set("is_scp_update","0").update();
        }else if (unreleased_sum.toString() == qty_sum.toString()) {
            //未发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",row.id).set("released_qty",0).set("unreleased_qty",unreleased_sum).set("status","new").set("is_scp_update","0").update();
        }else {
            //部分发放
            $.queryService.createUpdate("tm_scp_shipping_advice").eq("id",row.id).set("released_qty",released_sum).set("unreleased_qty",unreleased_sum).set("status","partial_released").set("is_scp_update","0").update();
        }
    }
    // 7、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.released_success")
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
function scpListIsNullOrEmpty(list) {
    if (list == null || list.size() <= 0) {
        return true;
    }else {
        return false;
    }
}

//发货通知-取消发放
actions.scpSaReleaseCancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    logmsg("=====取消发放开始=====" + rows);
    var sd_id_list=common.arrayList()
    for (var i = 0; i < rows.length; i++) {
        sd_id_list.add(rows[i].id)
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
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.not_new_or_cancel", [ob_no_list[0].ob__order_base_no], "默认内容");
        }
    }else{
        var or_no_list=$.queryService.select("tm_order_release").in("shipping_advice_id",sd_id_list).ne("confirm_status","NEW").findAll("order_no")
        if (or_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.not_new_order", [or_no_list[0].order_no], "默认内容");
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
                            throw  row.shipping_advice_no+$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.booking_commission");
                        }else if(bl_event_list[k].bl_event_code=='booking_cancel'){
                            break;
                        }
                    }
                }
            }
        }
        // 2、更新发货通知明细的 已发放数量为0，未发放数量为qty
        var sdl_list=$.queryService.select("tm_scp_shipping_advice_line").eq("shipping_advice_id",row.id).findAll()
        sdl_list.forEach(function (item){
            item.put("released_qty",0)
            item.put("unreleased_qty",item.qty)
            item.put("released_pallets",0)
            item.put("unreleased_pallets",item.pallets)
        })
        $.queryService.batchUpdate("tm_scp_shipping_advice_line", sdl_list,"released_qty","unreleased_qty","released_pallets","unreleased_pallets")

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
        row.put("is_scp_update","0")
        $.queryService.update("tm_scp_shipping_advice",row,"released_qty","unreleased_qty","status","is_scp_update")

    }

    // 6、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.back_success");

}

//发货通知发放生成运输订单头
function scpCreateOrderRelease($,head,line) {
    var order_no=$.businessNumberService.generateByCode("order_release_no");
    var order_release_map = common.hashMap();
    order_release_map.put("order_no",order_no);
    order_release_map.put("delivery_plan_id",head.delivery_plan_id);
    order_release_map.put("shipping_advice_id",head.id); //发货通知ID
    order_release_map.put("shipping_advice_no",head.shipping_advice_no); //发货通知
    order_release_map.put("order_type",head.order_type);  //订单类型
    order_release_map.put("channel",head.channel);  //销售类型
    order_release_map.put("region",head.region); //Region
    order_release_map.put("sales_area",head.sales_area); //销售区域
    order_release_map.put("customer_name",head.customer); //Customer 项目/客户
    order_release_map.put("customer_id",head.customer_id); //Customer 项目/客户
    order_release_map.put("pi_no",head.pi_number);  //GPI NO.
    order_release_map.put("inco_term",line.inco_term);  //贸易条款
    order_release_map.put("customer_inco_term",line.customer_inco_term);  //客户贸易条款
    order_release_map.put("plan_arrange_date",head.plan_arrange_date); //计划放货日期
    order_release_map.put("saler",head.saler);  //销售
    order_release_map.put("salesman_responsible_area",head.salesman_responsible_area);  //销售负责区域
    order_release_map.put("clearing_company",line.ac_set);  //账套
    order_release_map.put("arrange_date",head.arrange_date); //放货日期
    order_release_map.put("transport_mode",head.transport_mode); //运输方式
    order_release_map.put("business_type",head.business_type); //业务类型
    order_release_map.put("area_sub_no",head.area_sub_no); //区域细分
    order_release_map.put("release_batch",head.release_batch); //发货批次
    order_release_map.put("or_generate_source","scp"); //运输订单生成来源
    if (line.inco_term != 'FCA') {
        order_release_map.put("port_of_dest_location_id",line.port_of_dest_location_id);  //到货港-目的港
        order_release_map.put("port_of_dest_location_name",line.port_of_dest_location_name);  //到货港-目的港
    }
    // 始发地
    var source_list= $.queryService.select("md_location").eq("id",line.reservoir_area_id).findAll("city");
    if (source_list.size() > 0) {
        var city_list=$.queryService.select("md_city_query").eq("name",source_list[0].city).findAll("id")
        if (city_list.size()>0){
            order_release_map.put("source_location_id",city_list[0].id);  //库区城市-始发地
        }else{
            order_release_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
        }
    }else {
        order_release_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
    }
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
    order_release_map.put("log_work_group",head.log_work_group);  //物流工作组
    order_release_map.put("execute_bu",head.execute_bu);  //bu
    order_release_map.put("data_source",head.data_source);  //bu
    $.queryService.insert("tm_order_release",order_release_map);
    return order_no;
}
//发货通知生成运输订单明细
common.scpCreateOrderReleaseLine = function($,linesData,order_no,order_type,customer,shipping_advice_line_length,is_inner) {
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
    // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
    var exw_code = common.arrayList();  //用于记录exw的的发货通知明细行号；

    var updateSdlList = common.arrayList(); //用于记录需要更新目的地的发货通知明细行号；
    var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
    for (var i = 0; i < linesData.length; i++) {
        // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
        total_power_count = total_power_count + linesData[i].power*linesData[i].unreleased_qty; //累加功率？累加总功率
        total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量

        //校验贸易条款、结算公司
        if (i > 0) {
            if (linesData[i].inco_term != linesData[0].inco_term) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.different_inco_term");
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

        /*order_release_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id) //目的港
        order_release_line_map.put("port_of_dest_location_name",linesData[i].port_of_dest_location_name) //目的港名称*/

        order_release_line_map.put("reservoir_area",linesData[i].reservoir_area) //库区
        order_release_line_map.put("reservoir_area_id",linesData[i].reservoir_area_id) //库区id
        order_release_line_map.put("reservoir_area_code",linesData[i].reservoir_area_code) //库区code
        order_release_line_map.put("weight",linesData[i].weight) //重量
        order_release_line_map.put("execute_bu",linesData[i].execute_bu)
        order_release_line_map.put("gpi",linesData[i].gpi_no)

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

        // 23-02-09 gaoyang 明细增加始发地、目的地、始发港(发放后手动填写)、目的港
        order_release_line_map.put("source_location_id",linesData[i].reservoir_area_id)  //始发地id--库区
        // 库区id是否存在，存在则记录地点信息，并发放至基础订单
        if (!_isNullOrEmpty(linesData[i].reservoir_area_id)) {
            if (_isNullOrEmpty(location_map[linesData[i].reservoir_area_id])) {
                var location_check_list = $.queryService.select("md_warehouse_area_query").eq("id",linesData[i].reservoir_area_id).eq("is_active","Y").findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].reservoir_area_id] = location_check_list[0];
                }
            }
            if(!common.isNullOrEmpty(location_map[linesData[i].reservoir_area_id])){
                order_release_line_map.put("source_contact_name",location_map[linesData[i].reservoir_area_id].contact__name);  //发货联系人
                order_release_line_map.put("source_contact_tel",location_map[linesData[i].reservoir_area_id].contact__phone);  //发货联系方式
                order_release_line_map.put("source_location_province",location_map[linesData[i].reservoir_area_id].province);  //发货省份
                order_release_line_map.put("source_location_city",location_map[linesData[i].reservoir_area_id].city);  //发货城市
                order_release_line_map.put("source_destination",location_map[linesData[i].reservoir_area_id].description);  //发货详细地址
            }
        }
        // 如果目的地不存在，则匹配
        /*if (_isNullOrEmpty(linesData[i].dest_location_id)) {

            var line_dest_location_id = common.get_dest_location_id($,linesData[i].dest_contact_name,linesData[i].dest_contact_tel,linesData[i].destination,customer);
            order_release_line_map.put("dest_location_id",line_dest_location_id)  //目的地gid--目的地
            linesData[i].dest_location_id = line_dest_location_id;
            updateSdlList.add(linesData[i]);
        }
        logmsg("========linesData[i].dest_location_id======" + linesData[i].dest_location_id);
        logmsg("========dest_location_id是否为空======" + _isNullOrEmpty(linesData[i].dest_location_id));
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (_isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].dest_location_id).findAll();
                if (location_check_list.size() > 0) {
                    location_map[linesData[i].dest_location_id] = location_check_list[0];
                    // 若目的地失效，则更改为有效
                    if (location_check_list[0].is_active != '1') {
                        var args=[location_check_list[0].name]
                        throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.is_invalid", args, "默认内容");
                    }
                }else {
                    var args=[linesData[i].dest_location_id]
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.scpCreateOrderBaseLine.location_deleted", args, "默认内容");
                }
            }
            order_release_line_map.put("dest_contact_name",location_map[linesData[i].dest_location_id].contact__name);  //收货联系人
            order_release_line_map.put("dest_contact_tel",location_map[linesData[i].dest_location_id].contact__phone);  //收货联系方式
            order_release_line_map.put("dest_location_province",location_map[linesData[i].dest_location_id].province);  //收货省份
            order_release_line_map.put("dest_location_city",location_map[linesData[i].dest_location_id].city);  //收货城市
            order_release_line_map.put("dest_location_detail",location_map[linesData[i].dest_location_id].description);  //收货详细地址
        }*/

        order_release_line_map.put("power",linesData[i].power*linesData[i].unreleased_qty)  //Vol(W)
        logmsg("===========插入之前的line_map为"+order_release_line_map)
        $.queryService.insert("tm_order_release_line",order_release_line_map);
        logmsg("===========插入之后的line_map方法为"+order_release_line_map)
    }
    //根据基础订单明细的产品获取总重量和总体积
    var weight_volume_map=common.scp_shipping_advice_get_total_weight_and_volume($,type_list)
    map.put("total_power_count",total_power_count);
    map.put("total_qty_count",total_qty_count);
    map.put("total_free_qty_count",total_free_qty_count);
    map.put("exw_code",exw_code);
    map.put("total_weight",weight_volume_map.total_weight);
    map.put("total_volume",weight_volume_map.total_volume);
    return map;
}