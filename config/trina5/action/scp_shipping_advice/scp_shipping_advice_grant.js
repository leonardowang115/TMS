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
                if (common.isNullOrEmpty(check_term_map[linesData[j].inco_term])) {
                    check_term_map[linesData[j].inco_term] = 1;
                    check_term_count++;
                }
            }
            if (common.isNullOrEmpty(row.order_type)) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
            }
            var check_term_map_length = 0;
            for (var key in check_term_map) {
                check_term_map_length++;
            }
            if (row.order_type.indexOf('国际') >= 0) {
                if (check_term_map_length > 1 && common.isNullOrEmpty(check_term_map.get("EXW"))) {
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
                var total_map = common.scpCreateOrderBaseLine($,linesData,order_base_no,row.order_type,row.customer,row.shipping_advice_refer_id);
                // 5、更新基础订单头的总功率和总片数
                var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
                $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("pallets",total_map.totle_pallets)
                      .set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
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
                $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("pallets",total_map.totle_pallets).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).set("shipping_advice_refer_id",total_map.shipping_advice_refer_id).set("pi_no",total_map.pi_no).update();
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
    order_base_map.put("shipping_advice_refer_id", head.shipping_advice_refer_id); //发货通知ID

    order_base_map.put("order_type", head.order_type);  //订单类型
    order_base_map.put("rr_quarter", head.rr_quarter);  //销售确认季度
    order_base_map.put("channel", head.channel);  //销售类型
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
    order_base_map.put("arrange_date",head.plan_arrange_date); //计划放货日期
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
    order_base_map.put("remark",head.remark); //备注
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
    order_base_map.put("data_source",head.data_source);  //数据来源
    order_base_map.put("is_old_system",head.is_old_system);  //是否来源老系统
    $.queryService.insert("tm_order_base",order_base_map);
    return order_base_no;
}
//发货通知生成基础订单明细
common.scpCreateOrderBaseLine = function($,linesData,order_base_no,order_type,customer,shipping_advice_refer_id,shipping_advice_line_length,is_inner) {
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
    var totle_pallets=0;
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
        if(!common.isNullOrEmpty(shipping_advice_line_length)){
            var order_base_line_no = order_base_no + '-' + common.PrefixInteger(shipping_advice_line_length+1,5);
            order_base_line_no=common.get_final_order_base_line_no($,order_base_line_no,order_base_no,shipping_advice_line_length)
        }else{
            var order_base_line_no = order_base_no + '-' + common.PrefixInteger((i+1),5);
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
        order_base_line_map.put("shipping_advice_line_no",linesData[i].shipping_advice_line_no); //发货通知明细id
        order_base_line_map.put("shipping_advice_refer_id",linesData[i].shipping_advice_refer_id); //发货通知行号

        order_base_line_map.put("ori_receiving_warehouse",linesData[i].ori_receiving_warehouse) //原始收货仓库
        order_base_line_map.put("out_so",linesData[i].out_so) //外部so
        order_base_line_map.put("out_so_line_no",linesData[i].out_so_line_no) //外部so行号
        order_base_line_map.put("so",linesData[i].so) //内部so
        order_base_line_map.put("so_line_no",linesData[i].so_line_no) //SO行号
        order_base_line_map.put("sales_route",linesData[i].sales_path) //销售路径/交易路径
        order_base_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id) //目的港
        order_base_line_map.put("port_of_dest_location_name",linesData[i].port_of_dest_location_name) //目的港名称
        order_base_line_map.put("inco_term",linesData[i].inco_term) //贸易条款
        order_base_line_map.put("customer_inco_term",linesData[i].customer_inco_term) //客户贸易条款
        order_base_line_map.put("acid",linesData[i].acid) //埃及海关要求
        order_base_line_map.put("fob",linesData[i].fob) //FOB代理
        order_base_line_map.put("region",linesData[i].region) //实际发货区域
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
        order_base_line_map.put("cell_supplier",linesData[i].cell_supplier) //电池供应商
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
            var check_is_free_qty_length=$.queryService.select("tm_order_base_line").eq("is_free_qty","1").eq("shipping_advice_line_id",linesData[i].id).count();
            if (check_is_free_qty_length <= 0) {
                if (((linesData[i].unreleased_qty + linesData[i].released_qty) == linesData[i].qty) && !common.isNullOrEmpty(linesData[i].free_qty) && linesData[i].free_qty > 0) {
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
       //hss 20250328 增加托盘数量
       totle_pallets = totle_pallets + parseInt(linesData[i].unreleased_pallets);
        // 23-02-09 gaoyang 明细增加始发地、目的地、始发港(发放后手动填写)、目的港
        order_base_line_map.put("port_of_dest_location_id",linesData[i].port_of_dest_location_id)  //目的港id--港口
        order_base_line_map.put("source_location_id",linesData[i].reservoir_area_id)  //始发地id--库区
        // 库区id是否存在，存在则记录地点信息，并发放至基础订单
        if (!common.isNullOrEmpty(linesData[i].reservoir_area_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].reservoir_area_id])) {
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
                order_base_line_map.put("source_location_name",location_map[linesData[i].reservoir_area_id].name);  //name
            }
        }
        order_base_line_map.put("dest_location_id",linesData[i].dest_location_id)  //目的地gid--目的地
        // 如果目的地不存在，则匹配
        if (common.isNullOrEmpty(linesData[i].dest_location_id)) {

            var dest_location_return_map = common.get_dest_location_id($,linesData[i].dest_contact_name,linesData[i].dest_contact_tel,linesData[i].dest_location_detail,customer);
            order_base_line_map.put("dest_location_id",dest_location_return_map.id)  //目的地gid--目的地
            //linesData[i].dest_location_id = dest_location_return_map.id;
            //updateSdlList.add(linesData[i]);
            $.queryService.createUpdate("tm_scp_shipping_advice_line").eq("id",linesData[i].id )
                .set("dest_location_id", dest_location_return_map.id).update();
        }
        logmsg("========linesData[i].dest_location_id======" + linesData[i].dest_location_id);
        logmsg("========dest_location_id是否为空======" + common.isNullOrEmpty(linesData[i].dest_location_id));
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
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
            order_base_line_map.put("dest_location_name",location_map[linesData[i].dest_location_id].name);  //收货地
        }

        order_base_line_map.put("total_w",linesData[i].power*linesData[i].unreleased_qty)  //Vol(W)
        logmsg("===========插入之前的line_map为"+order_base_line_map)
        $.queryService.insert("tm_order_base_line",order_base_line_map);
        logmsg("===========插入之后的line_map方法为"+order_base_line_map)
    }
    // 批量更新发货通知明细始发地gid
    /*if (updateSdlList.size() > 0) {
        logmsg("====更新目的地的的id")
        $.queryService.batchUpdate("tm_scp_shipping_advice_line", updateSdlList,"dest_location_id")
    }*/
    //根据基础订单明细的产品获取总重量和总体积
    var weight_volume_map=common.scp_shipping_advice_get_total_weight_and_volume($,type_list)
    map.put("total_power_count",total_power_count);
    map.put("total_qty_count",total_qty_count);
    map.put("total_free_qty_count",total_free_qty_count);
    map.put("exw_code",exw_code);
    map.put("total_weight",weight_volume_map.total_weight);
    map.put("total_volume",weight_volume_map.total_volume);
    map.put("totle_pallets",totle_pallets);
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
        if (check_list[0].cmbu=='1' && common.isNullOrEmpty(linedata.lot_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_lot_no", [linedata.shipping_advice_line_no.substring(0,16)], "默认内容");
        }
        sdl_gid_list.add(linedata.id);
    })
    if(sdl_gid_list.size()<=0){
        throw '请勾选明细进行此操作'
    }
    var exsit_line_data_count= $.queryService.select("tm_scp_shipping_advice_line").in("id",sdl_gid_list).findAll()
    logmsg("=====exsit_line_data_count"+exsit_line_data_count)
    logmsg("=====linesData_length"+linesData.length)
    if(exsit_line_data_count.size()!=linesData.length){
        throw '勾选的数据被他人修改或删除,请刷新页面重试'
    }else{
        exsit_line_data_count.forEach(function (exsit){
            linesData.forEach(function (line){
                if(exsit.id.toString()==line.id.toString()){
                    //同一条数据判断已发放数量
                    if(exsit.released_qty!=line.released_qty){
                        throw '勾选的数据被他人修改或删除,请刷新页面重试'
                    }
                }
            })
        })
    }
    var exw_code = common.arrayList();
    var is_oversea = false;
    if (rows[0].order_type.indexOf('国际') >= 0) {
        is_oversea = true;
    }
    // 0、校验头信息
    for (var i = 0; i < rows.length; i++) {
        sd_gid_list.add(rows[i].id);
        if (common.isNullOrEmpty(rows[i].order_type)) {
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
            if (!common.isNullOrEmpty(linesData[i].unreleased_pallets) && !common.isNullOrEmpty(linesData[i].qty_per_pallet) && linesData[i].unreleased_pallets>0 && linesData[i].qty_per_pallet>0) {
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
            }else {
              update.set("unreleased_pallets",0).set("released_pallets",linesData[i].pallets);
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
        var total_map = common.scpCreateOrderBaseLine($,linesData,order_base_no,rows[0].order_type,rows[0].customer,rows[0].shipping_advice_refer_id);
        // 5、更新基础订单头的总功率和总片数
        var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("pallets",total_map.totle_pallets).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else{
        //国内发货通知直接生成运输订单
        // 3、生成运输订单头
        var order_no = scpCreateOrderRelease($,rows[0],linesData[0]);
        // 4、生成运输订单明细
        var total_map = common.scpCreateOrderReleaseLine($,linesData,order_no,rows[0].order_type,rows[0].customer);
        // 5、更新运输订单头的总功率和总片数
        var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).set("pallets",total_map.totle_pallets).set("shipping_advice_refer_id",total_map.shipping_advice_refer_id).set("pi_no",total_map.pi_no).update();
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
var isNullOrEmpty = function(obj) {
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
        var or_no_list=$.queryService.select("tm_order_release_line_with_or").in("shipping_advice_id",sd_id_list).ne("or__confirm_status","NEW").findAll("order_no")
        if (or_no_list.size() > 0) {
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.not_new_order", [or_no_list[0].order_no], "默认内容");
        }
    }

    var order_base_id_set = new java.util.HashSet()
    var order_release_id_set = new java.util.HashSet()
    // 1、循环发货通知
    for (var i = 0; i < rows.length; i++) {
        var row = rows[i];
        //校验对应的基础订单是否生成订舱委托事件
        if(is_oversea){
            var ob_list=$.queryService.select("tm_order_base_line_with_ob").eq("shipping_advice_id",row.id).findAll("ob__id")
            if (ob_list.length){
                var bl_event_list=$.queryService.select("tm_bl_event").eq("order_base_id",ob_list[0].ob__id).orderBy("insert_date","DESC").findAll("bl_event_code");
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
            var ob_no_list=$.queryService.select("tm_order_base_line_with_ob").eq("shipping_advice_id",row.id).findAll("order_base_id")
            ob_no_list.forEach(function (ob){
                order_base_id_set.add(ob.order_base_id)
            })
            $.queryService.delete("tm_order_base_line").eq("shipping_advice_id",row.id).execute();
        }else{
            var or__list=$.queryService.select("tm_order_release_line_with_or").eq("shipping_advice_id",row.id).findAll("order_release_id")
            or__list.forEach(function (or){
                order_release_id_set.add(or.order_release_id)
            })
            $.queryService.delete("tm_order_release_line").eq("shipping_advice_id",row.id).execute();
        }

        // 4、回调发货通知头状态及发放总数量
        row.put("released_qty",0)
        row.put("unreleased_qty",row.qty)
        row.put("status","release_cancel")
        row.put("is_scp_update","0")
        $.queryService.update("tm_scp_shipping_advice",row,"released_qty","unreleased_qty","status","is_scp_update")

    }
    logmsg("=====order_base_id的列表为"+order_release_id_set)
    if(order_base_id_set.size()>0){
        //删除基础订单明细的基础订单号
        order_base_id_set.forEach(function (order_base_id){
            //对每一个基础订单进行汇总更新
            var ob_lines=$.queryService.select("tm_order_base_line_query").eq("order_base_id",order_base_id).findAll()
            if(ob_lines.size()>0){
                var total_power_count=0;
                var total_qty_count=0;
                var total_free_qty_count=0;
                var total_pallets=0;
                var total_weight=0;
                var total_count=0;
                var total_volume=0;
                var total_released_qty=0;
                var total_unreleased_qty=0;
                ob_lines.forEach(function (ob_line){
                    total_power_count+=ob_line.power*ob_line.qty
                    total_qty_count+=parseInt(ob_line.qty)
                    total_free_qty_count+=parseInt(ob_line.free_qty)
                    total_pallets+=parseInt(ob_line.pallets)
                    total_weight+=common.isNullOrEmpty(ob_line.net_weight)?0:parseInt(ob_line.net_weight)
                    total_count+=common.isNullOrEmpty(ob_line.quantity)?0:parseInt(ob_line.quantity)
                    total_volume+=common.isNullOrEmpty(ob_line.volume)?0:parseInt(ob_line.volume)
                    total_released_qty+=parseInt(ob_line.released_qty)
                    total_unreleased_qty+=parseInt(ob_line.unreleased_qty)
                })
                if (total_released_qty.toString() == total_qty_count.toString()) {
                    //全部发放
                    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id)
                        .set("released_qty",total_qty_count)
                        .set("qty",total_qty_count)
                        .set("free_qty",total_free_qty_count)
                        .set("total_count",total_count)
                        .set("total_weight",total_weight)
                        .set("total_volume",total_volume)
                        .set("pallets",total_pallets)
                        .set("unreleased_qty",0)
                        .set("power",total_power_count)
                        .set("total_mw",(total_power_count/1000000).toFixed(4))
                        .set("status","released").update();
                }else if (total_unreleased_qty.toString() == total_qty_count.toString()) {
                    //未发放
                    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id)
                        .set("released_qty",0)
                        .set("unreleased_qty",total_unreleased_qty)
                        .set("qty",total_qty_count)
                        .set("free_qty",total_free_qty_count)
                        .set("total_count",total_count)
                        .set("total_weight",total_weight)
                        .set("total_volume",total_volume)
                        .set("pallets",total_pallets)
                        .set("power",total_power_count)
                        .set("total_mw",(total_power_count/1000000).toFixed(4))
                        .set("status","new").update();
                }else {
                    //部分发放
                    $.queryService.createUpdate("tm_order_base").eq("id",order_base_id)
                        .set("released_qty",total_released_qty)
                        .set("unreleased_qty",total_unreleased_qty)
                        .set("qty",total_qty_count)
                        .set("free_qty",total_free_qty_count)
                        .set("total_count",total_count)
                        .set("total_weight",total_weight)
                        .set("total_volume",total_volume)
                        .set("pallets",total_pallets)
                        .set("power",total_power_count)
                        .set("total_mw",(total_power_count/1000000).toFixed(4))
                        .set("status","partial_released").update();
                }
            }else{
                //没有有效明细直接删除基础订单
                $.queryService.delete("tm_order_base").eq("id",order_base_id).execute();
            }
        })
    }
    if(order_release_id_set.size()>0){
        //删除订单明细的订单号
        order_release_id_set.forEach(function (order_release_id){
            //对每一个运输订单进行更新汇总
            var orl_count_list=$.queryService.select("tm_order_release_line").ne("scp_deleted","Y").eq("order_release_id",order_release_id).findAll("pallets","qty","power")
            if(orl_count_list.size()>0){
                var power=0
                var qty=0
                var pallets=0
                orl_count_list.forEach(function (orl){
                    qty+=orl.qty
                    pallets+=orl.pallets
                    power+=orl.power*orl.qty
                })
                $.queryService.createUpdate("tm_order_release").eq("id",order_release_id)
                    .set("power",power)
                    .set("total_mw",power/1000000)
                    .set("qty",qty)
                    .set("pallets",pallets).update()
            }else{
                $.queryService.delete("tm_order_release").eq("id",order_release_id).execute();
            }
        })
    }
    // 6、返回信息
    response.code = "none";
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseCancel.back_success");

}

//发货通知发放生成运输订单头
function scpCreateOrderRelease($,head,line,equipment_id,equipment) {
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
    order_release_map.put("inco_term",line.inco_term);  //贸易条款
    order_release_map.put("pi_no",head.pi_number);  //GPI NO.
    order_release_map.put("customer_inco_term",line.customer_inco_term);  //客户贸易条款
    order_release_map.put("plan_arrange_date",head.plan_arrange_date); //计划放货日期
    order_release_map.put("saler",head.saler);  //销售
    order_release_map.put("salesman_responsible_area",head.salesman_responsible_area);  //销售负责区域
    order_release_map.put("clearing_company",line.ac_set);  //账套
    var index=common.isNullOrEmpty(line.gpi_no)?-1:line.gpi_no.indexOf("-")
    if (index>0){
        var ac_set=line.gpi_no.substring(0,index)
        order_release_map.put("clearing_company",ac_set);  //账套
    }
    order_release_map.put("arrange_date",head.arrange_date); //放货日期
    order_release_map.put("transport_mode",head.transport_mode); //运输方式
    order_release_map.put("business_type",head.business_type); //业务类型
    order_release_map.put("area_sub_no",head.area_sub_no); //区域细分
    order_release_map.put("release_batch",head.release_batch); //发货批次
    order_release_map.put("or_generate_source","scp"); //运输订单生成来源
    order_release_map.put("arrange_date",head.plan_arrange_date); //放货时间
    order_release_map.put("order_remark",head.remark); //备注
    if (line.inco_term != 'FCA') {
        order_release_map.put("port_of_dest_location_id",line.port_of_dest_location_id);  //到货港-目的港
        order_release_map.put("port_of_dest_location_name",line.port_of_dest_location_name);  //到货港-目的港
    }
    var cost_center = '';
    var sql = "select sou1,sou2,des from tri_md_base_data where query_type='SALE_ZONE_TO_COST_CENTER' and sou1 is not null group by sou1,sou2,des order by sou2";
    var sales_area_check_list = $.queryService.jdbcTemplate.queryForList(sql);
    var check_sales_area_to_center = true;
    for (var k = 0; k < sales_area_check_list.length; k++) {
        if (sales_area_check_list[k].sou1 == head.sales_area) {
            if (common.scpStrIsNullOrEmpty(sales_area_check_list[k].sou2)) {
                check_sales_area_to_center = false;
                cost_center = sales_area_check_list[k].des;
            }else {
                if (sales_area_check_list[k].sou2 == head.channel) {
                    // sou2不为空时
                    check_sales_area_to_center = false;
                    cost_center = sales_area_check_list[k].des;
                    break;
                }
            }
        }
    }
    order_release_map.put("cost_center",cost_center); //成本中心

    // 始发地
    /*var source_list= $.queryService.select("md_location").eq("id",line.reservoir_area_id).findAll("city");
    if (source_list.size() > 0) {
        var city_list=$.queryService.select("md_city_query").eq("name",source_list[0].city).findAll("id")
        if (city_list.size()>0){
            order_release_map.put("source_location_id",city_list[0].id);  //库区城市-始发地
        }else{
            order_release_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
        }
    }else {

    }*/
    order_release_map.put("source_location_id",line.reservoir_area_id);  //库区-始发地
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
    order_release_map.put("data_source",head.data_source);  //数据来源
    order_release_map.put("is_old_system",head.is_old_system);  //是否来源老系统
    if(!common.isNullOrEmpty(equipment)){
        order_release_map.put("equipment_id",equipment_id);  //车型id
        order_release_map.put("equipment",equipment);  //车型
    }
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
    var totle_pallets=0;
    //定义总重量总体积和存放基础订单明细的产品list
    var type_list=common.arrayList()
    var total_free_qty_count = 0;  //总免费片数
    // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
    var exw_code = common.arrayList();  //用于记录exw的的发货通知明细行号；
    var pj_pi_no=""
    var pj_pi_no_set=new java.util.HashSet()
    var updateSdlList = common.arrayList(); //用于记录需要更新目的地的发货通知明细行号；
    var location_map = common.hashMap();  //用于记录始发目的地的省市区联系人等信息；
    var shipping_advice_id_set = new java.util.HashSet()
    for (var i = 0; i < linesData.length; i++) {
        // 23-02-09 gaoyang 增加校验国际业务-EXW条款不可发放；
        total_power_count = total_power_count + linesData[i].power*linesData[i].unreleased_qty; //累加功率？累加总功率
        total_qty_count = total_qty_count + parseInt(linesData[i].unreleased_qty);  //累加发放数量
        if(!common.isNullOrEmpty(linesData[i].gpi_no)){
            pj_pi_no_set.add(linesData[i].gpi_no)
        }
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
        shipping_advice_id_set.add(linesData[i].shipping_advice_id)
        /*构造基础订单明细数据*/
        var order_release_line_map = common.hashMap();
        order_release_line_map.put("order_line_no",order_line_no); //运输订单明细行号
        var or=$.queryService.select("tm_order_release").eq("order_no",order_no).find();
        order_release_line_map.put("order_no",order_no);//运输订单号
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
        order_release_line_map.put("new_ac_set",linesData[i].ac_set)
        order_release_line_map.put("customer_pi",linesData[i].customer_pi_number)
        order_release_line_map.put("sales_route",linesData[i].sales_path)

        order_release_line_map.put("lot_no",linesData[i].lot_no) //Lot No.
        order_release_line_map.put("product_id",linesData[i].product_id)
        order_release_line_map.put("product_name",linesData[i].product_name)
        order_release_line_map.put("product_type",linesData[i].product_type)
        order_release_line_map.put("product_code",linesData[i].product_code)

        order_release_line_map.put("power",linesData[i].power)  //功率
        order_release_line_map.put("qty",linesData[i].unreleased_qty)  //Qty
        order_release_line_map.put("salesman_responsible_area",linesData[i].salesman_responsible_area)  //销售员负责区域

        if (!is_inner) {
            var check_is_free_qty_length=$.queryService.select("tm_order_release_line").eq("is_free_qty","1").eq("shipping_advice_line_id",linesData[i].id).count();
            if (check_is_free_qty_length <= 0) {
                if (((linesData[i].unreleased_qty + linesData[i].released_qty) == linesData[i].qty) && !common.isNullOrEmpty(linesData[i].free_qty) && linesData[i].free_qty > 0) {
                    total_free_qty_count = total_free_qty_count + parseInt(common.isNullOrEmpty(linesData[i].free_qty)?0:linesData[i].free_qty);
                    order_release_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
                    order_release_line_map.put("is_free_qty",'1')  //is_free_qty
                }else {
                    order_release_line_map.put("free_qty",0)  //free_qty
                    order_release_line_map.put("is_free_qty",'0')  //is_free_qty
                }
            }
        }else {
            total_free_qty_count = total_free_qty_count + parseInt(common.isNullOrEmpty(linesData[i].free_qty)?0:linesData[i].free_qty);
            order_release_line_map.put("free_qty",linesData[i].free_qty)  //free_qty
            order_release_line_map.put("is_free_qty",'1')  //is_free_qty
        }

        order_release_line_map.put("pallets",linesData[i].unreleased_pallets)  //托盘数-发放托盘数
      //hss 20250328 增加托盘数量
      totle_pallets = totle_pallets + parseInt(linesData[i].unreleased_pallets);
        // 23-02-09 gaoyang 明细增加始发地、目的地、始发港(发放后手动填写)、目的港
        order_release_line_map.put("source_location_id",linesData[i].reservoir_area_id)  //始发地id--库区
        // 库区id是否存在，存在则记录地点信息，并发放至基础订单
        if (!common.isNullOrEmpty(linesData[i].reservoir_area_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].reservoir_area_id])) {
                var location_check_list = $.queryService.select("md_location_with_contact_query").eq("id",linesData[i].reservoir_area_id).findAll();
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
                order_release_line_map.put("source_location_name",location_map[linesData[i].reservoir_area_id].name);  //发货地
            }
        }
        // 如果目的地不存在，则匹配
        logmsg("========dest_location_id是否为空======" + common.isNullOrEmpty(linesData[i].dest_location_id));
        if (!common.isNullOrEmpty(linesData[i].dest_location_id)) {
            if (common.isNullOrEmpty(location_map[linesData[i].dest_location_id])) {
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
            order_release_line_map.put("dest_location_description",location_map[linesData[i].dest_location_id].description);  //收货详细地址
            order_release_line_map.put("dest_location_name",location_map[linesData[i].dest_location_id].name);  //收货地
            order_release_line_map.put("dest_location_id",linesData[i].dest_location_id);  //收货地
        }

        order_release_line_map.put("power",linesData[i].power)  //功率
        order_release_line_map.put("region",linesData[i].region)  //实际发货区域
        order_release_line_map.put("busbar",linesData[i].busbar)
        order_release_line_map.put("color",linesData[i].color)
        order_release_line_map.put("pcs_source",linesData[i].pcs_source)
        order_release_line_map.put("pcs_source",linesData[i].pcs_source)
        order_release_line_map.put("current_grading",linesData[i].current_grading)  //电流分档
        order_release_line_map.put("total_power",linesData[i].power*linesData[i].unreleased_qty)  //Vol(W)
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
    map.put("totle_pallets",totle_pallets);
    logmsg("=====拼接的set为"+pj_pi_no_set)
    if(pj_pi_no_set.size()>0){
        pj_pi_no=pj_pi_no_set.toString().replace("[","").replace("]","").replaceAll(",","/")
    }
    map.put("pi_no",pj_pi_no);
    var shipping_advice_id_list=common.arrayList()
    shipping_advice_id_set.forEach(function (item){
        shipping_advice_id_list.add(item)
    })
    var shipping_advice_refer_id_list=$.queryService.select("tm_scp_shipping_advice").in("id",shipping_advice_id_list).findAll("shipping_advice_refer_id")
    var shipping_advice_refer_id_str=""
    shipping_advice_refer_id_list.forEach(function (sar){
        shipping_advice_refer_id_str+=sar.shipping_advice_refer_id+","
    })
    shipping_advice_refer_id_str=shipping_advice_refer_id_str.substring(0,shipping_advice_refer_id_str.lastIndexOf(","))
    map.put("shipping_advice_refer_id",shipping_advice_refer_id_str);
    return map;
}


//发货通知-按车次发放-打开panel
actions.scpSaInlandReleaseToOrByModelOpenPanel = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;
  logmsg("=====scpSaInlandReleaseToOrByModelOpenPanel=====rows=============" + rows)
  logmsg("=====scpSaInlandReleaseToOrByModelOpenPanel=====aux=============" + aux)

  var linesData = aux.linesData;
  var map = common.hashMap();

  if (rows.length <= 0) {
    throw '请勾选发货通知进行操作';
  }
  // else if (rows.length > 1) {
  //   throw '请勾选一条发货通知进行操作';
  // }
  if (common.isNullOrEmpty(rows[0].order_type)) {
      throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
  }
  if (rows[0].order_type.indexOf("国内") < 0) {
    // 海外操作
    throw '仅国内业务可使用[按车次发放]功能'
  }

  var spIdList = common.arrayList();
  if (common.isNullOrEmpty(linesData) || linesData.length <= 0) {
    for (var i = 0; i < rows.length; i++) {
      //校验业务类型是否不一致
      if (rows[i].order_type != rows[0].order_type) {
        throw '仅国内业务可使用[按车次发放]功能'
      }
      spIdList.add(rows[i].id);
    }
    linesData = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_id",spIdList).ne("scp_deleted",'Y').findAll();
  }

  if (linesData.size() <= 0) {
    throw '根据勾选的发货通知，未查到明细数据，请刷新后重试'
  }else {
    for (var i = 0; i < linesData.length; i++) {
      if (linesData[i].unreleased_qty > 0 && linesData[0].product_code != linesData[i].product_code) {
        throw '操作的明细数据中，有多种产品，不能按车次发放'
      }
    }
  }
  var equipment = rows[0].max_model;//最大车型
  var md_model_load_configQuery = $.queryService.select("md_model_load_configQuery").eq("product_code",linesData[0].product_code).eq("equipment_group",equipment).findAll();
  var pallets_num = 0;
  if (md_model_load_configQuery.size() > 0) {
    pallets_num = md_model_load_configQuery[0].pallets;
  }
  map.put("product_code",linesData[0].product_code);
  map.put("equipment",equipment);
  map.put("pallets",pallets_num);
  map.put("qty_per_pallets",0);

  response.setCode('dataset')
  response.appendCode('raw_event')
  response.appendData({
    'name': 'scpSaInlandReleaseToOrByModelPanel',
    'value': map
  })
  response.appendData(common.arrayList({
    'rawEventName': 'scpSaInlandReleaseToOrByModelOpenPanel1.showDialog',
    'rawEventData': 'data'
  }))
}

// 发货通知-按车次发放
actions.scpSaReleaseToOrByModelSubmit = function($,namespace, request, response) {
  // $.jdbcTemplate.update("call vpd.set_user('"+ $.userName  +"')")
  logmsg("==========scpSaReleaseToOrByModelSubmit========")
  var aux = request.body.aux;
  var rows = aux.rows;
  var type_check_map = common.hashMap();
  var scpSaInlandReleaseToOrByModelPanel = aux.scpSaInlandReleaseToOrByModelPanel;
  var linesData = aux.linesData;
  var selectAll = aux.selectAll;
  var obl_gid_str = '';
  // logmsg("===========aux==========" + aux);
  // logmsg("===========rows==========" + rows);
  // logmsg("===========scpSaInlandReleaseToOrByModelPanel==========" + scpSaInlandReleaseToOrByModelPanel);
  // logmsg("===========linesData==========" + linesData);

  // 1、校验所填数据是否有值
  var product_code = scpSaInlandReleaseToOrByModelPanel.product_code;  //产品
  var equipment_group = scpSaInlandReleaseToOrByModelPanel.equipment_group;  //车型
  var equipment_id = scpSaInlandReleaseToOrByModelPanel.equipment_id;  //车型
  var pallets = scpSaInlandReleaseToOrByModelPanel.pallets;  //托盘数
  var qty_per_pallets = scpSaInlandReleaseToOrByModelPanel.qty_per_pallets;  //每托片数
  var type_of_release_by_mode = scpSaInlandReleaseToOrByModelPanel.type_of_release_by_mode;  //装车方式

  if (common.isNullOrEmpty(product_code)) {
    throw '产品不能为空，请勾选产品不为空的明细数据，再操作'
  }else if (common.isNullOrEmpty(equipment_group) || common.isNullOrEmpty(equipment_id)) {
    throw '车型不能为空'
  }else if (common.isNullOrEmpty(pallets) || pallets == 0) {
    throw '托盘数未维护或未填写'
  }else if (pallets < 0) {
    throw '托盘数不能小于0'
  }else if (common.isNullOrEmpty(type_of_release_by_mode)) {
    throw '装车方式不能为空'
  }

  // else if (rows.size() > 1) {
  //   throw '请勾选一条发货通知后操作'
  // }
  if (rows.size() <= 0) {
    throw '请勾选发货通知后操作'
  }else {

    if (common.isNullOrEmpty(rows[0].order_type)) {
        throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByLot.order_type_not_empty", args, "默认内容");
    }
    if (rows[0].order_type.indexOf("国内") < 0) {
      // 海外操作
      throw '仅国内业务可使用[按车次发放]功能'
    }

    rows[0].equipment_id = equipment_id;
    // 2、按托盘数分割明细数据
    logmsg("=====pallets===" + pallets)
    logmsg("=====linesData=======1===========" + linesData)
    // 2023-07-25 gaoyang 若勾选了全部明细，则重新获取明细数据
    var rowHeadIdList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      rowHeadIdList.add(rows[i].id);
    }
    if (selectAll) {
      var splIdList = common.arrayList();
      for (var i = 0; i < linesData.length; i++) {
        splIdList.add(linesData[i].id);
      }
      var linesDataOther = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_id",rowHeadIdList).notIn("id",splIdList).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
      if (linesDataOther.length > 0) {
        linesData.addAll(linesDataOther);
      }
      logmsg("=====linesData.length=====2=====" + linesData.length);
    }
    if (linesData.size() <= 0) {
      // var sql = "select * from tri_order_base_line where order_base_gid = '"+ rows[0].order_base_gid +"' and unreleased_qty > 0";
      // logmsg("=============sql=============" + sql);
      // linesData = $.queryService.jdbcTemplate.queryForList(sql);
      var linesDataList = $.queryService.select("tm_scp_shipping_advice_line").in("shipping_advice_id",rowHeadIdList).ne("scp_deleted","Y").gt("unreleased_qty",0).findAll();
      linesData = linesDataList;
    }
    logmsg("=====linesData=======2=========" + linesData)
    var sdl_gid_list=common.arrayList()
    linesData.forEach(function (line){
        sdl_gid_list.add(line.id)
    })
    if(sdl_gid_list.size()<=0){
          throw '请勾选明细进行此操作'
    }
    var exsit_line_data_count= $.queryService.select("tm_scp_shipping_advice_line").in("id",sdl_gid_list).findAll()
    logmsg("=====exsit_line_data_count"+exsit_line_data_count)
    logmsg("=====linesData_length"+linesData.length)
    if(exsit_line_data_count.size()!=linesData.length){
          throw '勾选的数据被他人修改或删除,请刷新页面重试'
    }else{
          exsit_line_data_count.forEach(function (exsit){
              linesData.forEach(function (line){
                  if(exsit.id.toString()==line.id.toString()){
                      //同一条数据判断已发放数量
                      if(exsit.released_qty!=line.released_qty){
                          throw '勾选的数据被他人修改或删除,请刷新页面重试'
                      }
                  }
              })
          })
    }
    if (linesData.size() <= 0) {
      throw '根据勾选的发货通知['+ rows[0].shipping_advice_no +']，未查询到有效的发货通知明细'
    }else {
      for (var i = 0; i < linesData.length; i++) {
        if (linesData[i].scp_deleted=='Y'){
          throw "发货通知柜明细行号为"+linesData[i].shipping_advice_line_no+"的明细已存在删除标识,不能发放"
        }
        // 230508 gaoyang 组件无柜号发放校验逻辑增加--料件产品不能通过按车次发放
        if (common.isNullOrEmpty(linesData[i].product_type)) {
          //为空查询--
          var product_type = '';
          if (!type_check_map.get(linesData[i].product_code)) {
            var zjlj_list= $.queryService.select("md_product").eq("product_code",linesData[i].product_code).findAll("category1")
            if (zjlj_list.length && !common.isNullOrEmpty(zjlj_list[0].category1) && zjlj_list[0].category1.indexof('组件')>=0){
              type_check_map.put(linesData[i].product_code,"组件");
              product_type = "组件"; //产品-产品类型
            }else{
              type_check_map.put(linesData[i].product_code,"料件");
              product_type = "料件"; //产品-产品类型
            }
          }else {
            product_type = type_check_map.get(linesData[i].product_code); //产品-产品类型
          }
          if (product_type == "料件") {
            throw '发货通知['+ linesData[i].shipping_advice_refer_id +']的产品['+ linesData[i].product_code +']的产品类型不是组件，不能按车次发放'
          }
        }else {
          if (linesData[i].product_type.indexOf("料件")>=0) {
            throw '发货通知['+ linesData[i].shipping_advice_refer_id +']的产品['+ linesData[i].product_code +']的产品类型不是组件，不能按车次发放'
          }
        }
        // 组件无柜号不能发放
        if (common.isNullOrEmpty(linesData[i].lot_no) && rows[0].order_type.indexOf("组件")>=0) {
          throw '组件业务，没有柜号的发货通知不能发放'
        }

        if (common.isNullOrEmpty(linesData[i].qty_per_pallet) || linesData[i].qty_per_pallet <= 0) {
          throw '勾选的发货通知明细['+ linesData[i].shipping_advice_line_no +']的每托片数为空或小于等于0，不能按车次发放'
        }
        if (common.isNullOrEmpty(linesData[i].pallets) || linesData[i].pallets <= 0) {
          throw '勾选的发货通知明细['+ linesData[i].shipping_advice_line_no +']的托盘数为空或小于等于0，不能按车次发放'
        }
        if (common.isNullOrEmpty(linesData[i].unreleased_pallets) || linesData[i].unreleased_pallets <= 0) {
          throw '勾选的发货通知明细['+ linesData[i].shipping_advice_line_no +']的未发放托盘数为空或小于等于0，不能按车次发放'
        }
        var multiple = linesData[i].unreleased_qty/linesData[i].qty_per_pallet;
        var multiple_ceil = Math.ceil(linesData[i].unreleased_qty/linesData[i].qty_per_pallet);
        if (multiple != multiple_ceil) {
          throw '勾选的发货通知明细['+ linesData[i].shipping_advice_line_no +']的发放数量不是每托片数的整数倍，不能按车次发放'
        }
        if (multiple > linesData[i].unreleased_pallets) {
          throw '根据勾选的发货通知明细['+ linesData[i].shipping_advice_line_no +']的发放数量,计算出的托盘数大于未发放托盘数，不能按车次发放'
        }
        var total_released_qty = linesData[i].unreleased_qty + linesData[i].released_qty;
        if (total_released_qty > linesData[i].qty) {
          throw '勾选的发货通知明细['+ linesData[i].shipping_advice_line_no +']，填写的发放数量不能大于未发放数量'
        }

        // 校验完成后，更新发放托数和发放片数
        $.queryService.createUpdate("tm_scp_shipping_advice_line").eq("id",linesData[i].id).set("unreleased_qty",(linesData[i].qty-(linesData[i].released_qty+linesData[i].unreleased_qty))).set("released_qty",(linesData[i].released_qty+linesData[i].unreleased_qty)).set("unreleased_pallets",(linesData[i].pallets-(multiple+linesData[i].released_pallets))).set("released_pallets",(multiple+linesData[i].released_pallets)).update();
        linesData[i].unreleased_pallets = multiple;
      }
    }

    // var linesDataMap = splitLinesDateByPallet(pallets,linesData);
    var linesDataMap = common.splReleasesplitLinesDataByPallet1(pallets,linesData,type_of_release_by_mode);
    logmsg("=====linesDataMap===" + linesDataMap)
    spInlandReleaseToOrByModel($,rows[0],linesDataMap,equipment_id,equipment_group);

    //250427 gaoyang 免费片数处理调整
    var linesDataIdList = common.arrayList();
    //1-循环明细获取存在免费片数的明细数据
    for (var i = 0; i < linesData.length; i++) {
      linesDataIdList.add(linesData[i].id)
    }
    //2-查询免费片数不为空且大于0、全部发放掉的数据
    var linesDataHaveFreeQtyList = $.queryService.select("tm_scp_shipping_advice_line").in("id",linesDataIdList).gt("free_qty",0).eq("unreleased_qty", 0).isNotNull("free_qty").findAll();

    //免费片数处理
    var orId_str = '';
    for (var i = 0; i < linesDataHaveFreeQtyList.length; i++) {
      var lineDataFree = linesDataHaveFreeQtyList[i];

      var check_is_free_qty_sql = "select count(1) as countt from tri_tm_order_release_line where is_free_qty = 1 and shipping_advice_line_id = '"+ lineDataFree.id +"'";
      logmsg("=================check_is_free_qty_sql================" + check_is_free_qty_sql);
      var check_is_free_qty_list = $.queryService.jdbcTemplate.queryForList(check_is_free_qty_sql);
      if (check_is_free_qty_list[0].countt <= 0) {
        if ((lineDataFree.unreleased_qty + lineDataFree.released_qty) == lineDataFree.qty) {
          if (!common.isNullOrEmpty(lineDataFree.free_qty) && lineDataFree.free_qty > 0) {
            // 1、分别找到基础订单明细对应的某一条运输订单明细，并更新至免费片数、
            // 2、更新运输订单头上的免费片数字段
            var select_free_qty_sql = "select order_release_id,id,shipping_advice_line_id from tri_tm_order_release_line where shipping_advice_line_id = '"+ lineDataFree.id +"' order by insert_date desc";
            var select_free_qty_list = $.queryService.jdbcTemplate.queryForList(select_free_qty_sql);
            if (select_free_qty_list.size() > 0) {
              // 更新第一条的免费片数
              $.queryService.createUpdate("tm_order_release_line").eq("id",select_free_qty_list[0].id).set("free_qty",lineDataFree.free_qty).set("is_free_qty",1).update();
              // 清空其他数据的免费片数
              $.queryService.createUpdate("tm_order_release_line").eq("shipping_advice_line_id",lineDataFree.id).ne("id",select_free_qty_list[0].id).set("free_qty",0).set("is_free_qty",0).update();
              for (var j = 0; j < select_free_qty_list.length; j++) {
                if (j == 0) {
                  orId_str = "'" + select_free_qty_list[0].order_release_id + "'";
                }else {
                  orId_str = orId_str + ",'" + select_free_qty_list[j].order_release_id + "'";
                }
              }
            }
          }
        }
      }
    }

    // 更新头上的免费片数
    if (orId_str != '') {
      var orId_str_sql = "SELECT SUM(nvl(free_qty,0)) as sum_free_qty,order_release_id FROM tri_tm_order_release_line WHERE order_release_id in ("+ orId_str +") group by order_release_id";
      logmsg("======orId_str_sql======" + orId_str_sql);
      var orId_str_list = $.queryService.jdbcTemplate.queryForList(orId_str_sql);
      for (var i = 0; i < orId_str_list.length; i++) {
        $.queryService.createUpdate("tm_order_release").eq("id",orId_str_list[i].order_release_id).set("free_qty",orId_str_list[i].sum_free_qty).update();
      }
    }

    // 更新发货通知状态及数量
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
  }

  response.code = 'none';
  response.message = '发放成功';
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

// 发货通知-按车次发放-根据装车方式处理
/*
  1、将能单独成车的行数据进行处理；
  2、未能单独成车的行数据按装车方式分组，分组内优先拼车
  3、分组拼车后，仍有分组整体未能成车，则集体拼车
*/
common.splReleasesplitLinesDataByPallet1 = function(pallets_number,linesData,type_of_release_by_mode) {
  logmsg("==========splReleasesplitLinesDataByPallet1========")
  // logmsg("==========splReleasesplitLinesDataByPallet1====pallets_number====" + pallets_number)
  // logmsg("==========splReleasesplitLinesDataByPallet1====linesData====" + linesData)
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

//发货通知-按明细数量发放
actions.scpInlandSaReleaseToObByLine = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var linesData = request.body.aux.linesData;
    var selectAll = request.body.aux.selectAll;

    var sd_gid_list = common.arrayList();
    var sdl_gid_list = common.arrayList();
    var headMap = common.hashMap();
    linesData.forEach(function (linedata) {
        if (linedata.scp_deleted=='Y'){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.scp_deleted", [linedata.shipping_advice_line_no], "默认内容");
        }

        // 230517 lwl 增加校验-明细产品为组件时没有柜号不能按数量发放
        var check_list=$.queryService.select("md_product").eq("name",linedata.product_name).findAll("cmbu")
        if (check_list.length<=0) {
            throw linedata.product_name+$.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_goods")
        }
        if (check_list[0].cmbu=='1' && common.isNullOrEmpty(linedata.lot_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.no_lot_no", [linedata.shipping_advice_line_no.substring(0,16)], "默认内容");
        }
        sdl_gid_list.add(linedata.id);

    })
    if(sdl_gid_list.size()<=0){
        throw '请勾选明细进行此操作'
    }
    var exsit_line_data_count= $.queryService.select("tm_scp_shipping_advice_line").in("id",sdl_gid_list).findAll()
    logmsg("=====exsit_line_data_count"+exsit_line_data_count)
    logmsg("=====linesData_length"+linesData.length)
    if(exsit_line_data_count.size()!=linesData.length){
        throw '勾选的数据被他人修改或删除,请刷新页面重试'
    }else{
        exsit_line_data_count.forEach(function (exsit){
            linesData.forEach(function (line){
                if(exsit.id.toString()==line.id.toString()){
                    //同一条数据判断已发放数量
                    if(exsit.released_qty!=line.released_qty){
                        throw '勾选的数据被他人修改或删除,请刷新页面重试'
                    }
                }
            })
        })
    }
    var exw_code = common.arrayList();
    var is_oversea = false;
    if (rows[0].order_type.indexOf('国际') >= 0) {
        is_oversea = true;
        throw '国际业务不能使用[按明细数量发放]'
    }
    // 0、校验头信息
    for (var i = 0; i < rows.length; i++) {
        sd_gid_list.add(rows[i].id);
        if (common.isNullOrEmpty(rows[i].order_type)) {
            var args=[rows[i].shipping_advice_refer_id]
            throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.order_type_not_null", args, "默认内容");
        }
        if (i > 0) {
            if (rows[0].order_type != rows[i].order_type) {
                throw $.getProject().getMessageSourceAccessor().getMessage("response.scpSaReleaseToObByQty.different_order_type")
            }
        }
        headMap.put(rows[i].shipping_advice_refer_id, rows[i]);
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
            if (!common.isNullOrEmpty(linesData[i].unreleased_pallets) && !common.isNullOrEmpty(linesData[i].qty_per_pallet) && linesData[i].unreleased_pallets>0 && linesData[i].qty_per_pallet>0) {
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
            }else {
              update.set("unreleased_pallets",0).set("released_pallets",linesData[i].pallets);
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
        var total_map = common.scpCreateOrderBaseLine($,linesData,order_base_no,rows[0].order_type,rows[0].customer,rows[0].shipping_advice_refer_id);
        // 5、更新基础订单头的总功率和总片数
        var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
        $.queryService.createUpdate("tm_order_base").eq("order_base_no",order_base_no).set("unreleased_qty",total_map.total_qty_count).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("total_count",total_map.total_qty_count).set("pallets",total_map.totle_pallets).set("total_weight",total_map.total_weight).set("total_volume",total_map.total_volume).update();
    }else{
        //国内发货通知直接生成运输订单
        for (var i = 0; i < linesData.length; i++) {
          var headData = headMap.get(linesData[i].shipping_advice_refer_id);
          // 3、生成运输订单头
          var order_no = scpCreateOrderRelease($,headData,linesData[i]);
          // 4、生成运输订单明细
          var linesDataList = common.arrayList();
          linesDataList.add(linesData[i]);
          var total_map = common.scpCreateOrderReleaseLine($,linesDataList,order_no,headData.order_type,headData.customer);
          // 5、更新运输订单头的总功率和总片数
          var total_mw = scpStrIsNullOrEmpty(total_map.total_power_count) ? 0 : (total_map.total_power_count/1000000).toFixed(4);
          $.queryService.createUpdate("tm_order_release").eq("order_no",order_no).set("power",total_map.total_power_count).set("total_mw",total_mw).set("qty",total_map.total_qty_count).set("free_qty",total_map.total_free_qty_count).set("weight",total_map.total_weight).set("volume",total_map.total_volume).set("pallets",total_map.totle_pallets).set("shipping_advice_refer_id",total_map.shipping_advice_refer_id).set("pi_no",total_map.pi_no).update();
        }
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
//使用的order_base_line_no可能系统存在,需要使用新的
common.get_final_order_base_line_no=function ($,order_base_line_no,order_base_no,length){
    var count=$.queryService.select("tm_order_base_line").eq("order_base_line_no",order_base_line_no).count()
    logmsg("====查到的count为"+count)
    for (var i = 0; i < 300; i++) {
        order_base_line_no = order_base_no + '-' + common.PrefixInteger((length+i+1),5);
        logmsg("===生成的基础订单明细为"+order_base_line_no)
        // 检查新编号是否存在
        count = $.queryService.select("tm_order_base_line")
            .eq("order_base_line_no", order_base_line_no)
            .count();
        logmsg("===是否存在"+count)
        if(count<=0){
            break
        }
    }
    return order_base_line_no
}
