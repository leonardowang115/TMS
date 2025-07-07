function logmsg(msg) {
    common.getLogger("**********esbu_shipping_advice_import.js**********").info(msg);
}
//国内储能发货通知导入功能
actions.esbu_inland_shipping_advice_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var check_map=common.hashMap() //插入的map构造
    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        row.esbu_shipping_advice_no=$.businessNumberService.generateByCode("esbu_shipping_advice_no");
        lines=rows[i].line.rows //明细数据
        logmsg("lines:"+lines)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            //明细校验
            if (common.isNullOrEmpty(lines[j].product_name)){
                throw '货物名称不能为空;'
            }else if (common.isNullOrEmpty(lines[j].packaging_specifications)){
                throw '包装规格不能为空;'
            }else if (common.isNullOrEmpty(lines[j].weight_per_pallet)){
                throw '单件重量(KG)不能为空;'
            }else if (common.isNullOrEmpty(lines[j].qty)){
                throw '件数不能为空;'
            }
            if (common.isNullOrEmpty(lines[j].source_location_name)){
                throw '发货地名称不能为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map[lines[j].source_location_name]) {
                    //没有此类数据
                    check_map[lines[j].source_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[j].source_location_name).findAll();
                }
                check_list = check_map[lines[j].source_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == lines[j].source_location_name) {
                        lines[j].source_location_id=check_list[n].id
                        lines[j].source_location_name=check_list[n].name
                        lines[j].source_location_description=check_list[n].description
                        lines[j].source_location_contact=check_list[n].contact__name
                        lines[j].source_location_phone=check_list[n].contact__phone
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '系统中不存在的发货地:'+lines[j].source_location_name
                }
            }
            if (common.isNullOrEmpty(lines[j].dest_location_name)){
                throw '收货地名称不能为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map[lines[j].dest_location_name]) {
                    //没有此类数据
                    check_map[lines[j].dest_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[j].dest_location_name).findAll();
                }
                check_list = check_map[lines[j].dest_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == lines[j].dest_location_name) {
                        lines[j].dest_location_id=check_list[n].id
                        lines[j].dest_location_name=check_list[n].name
                        lines[j].dest_location_description=check_list[n].description
                        lines[j].dest_location_contact=check_list[n].contact__name
                        lines[j].dest_location_phone=check_list[n].contact__phone
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '系统中不存在的收货地:'+lines[j].dest_location_name
                }
            }

        }
        //判断是否已存在
        var list=$.queryService.select("tm_esbu_shipping_advice_query").eq("shipping_advice_no",row.esbu_shipping_advice_no).findAll()
        if (list.length>0){
            //已存在
            message+='第'+ _row_nums + '发货通知行号为'+row.esbu_shipping_advice_no+'的数据已存在,不能重复导入;'
        }else {
            //执行新增
            try {
                insert_map.put("header",row)
                var line_map=common.hashMap()
                line_map.put("rows",lines)
                insert_map.put("line",line_map)
                logmsg("导入之前的数据为"+common.toJson(insert_map))
                $.queryService.insert("tm_esbu_shipping_advice_query", insert_map)
            } catch (e) {
                if (!_isNullOrEmpty(e._row_num)) {
                    message+='第'+(e._row_num)+'行发货通知'+e.msg;
                }else {
                    message+='发货通知行号为'+row.esbu_shipping_advice_no+'的发货通知'+e;
                }
            }
        }
    }
    //头校验
    if (common.isNullOrEmpty(row.transport_mode)){
        throw '运输方式不能为空;'
    }
    if (common.isNullOrEmpty(row.cost_center)){
        throw '成本中心不能为空;'
    }
    if (common.isNullOrEmpty(row.business_type)){
        throw '业务类型不能为空;'
    }
    if(row.business_type='销售业务'){
        if (common.isNullOrEmpty(row.customer)){
            throw '客户简称不能为空;'
        }
    }
    if (common.isNullOrEmpty(row.order_type)){
        throw '订单类型不能为空;'
    }
    if (common.isNullOrEmpty(row.early_pickup_date)){
        throw '预计提货日期不能为空;'
    }
    if (common.isNullOrEmpty(row.submitter)){
        throw '提报人不能为空;'
    }
    var company_list=$.queryService.select("md_clearing_company_query").eq("code",row.new_ac_set).findAll()
    if (company_list.length<=0){
        throw '填写的账套['+row.new_ac_set+"]不正确,请检查"
    }


    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}
//国内储能项目发货通知导入功能
actions.esbu_shipping_advice_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)

    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var count=0
    var check_map=common.hashMap()
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+row)
        row.esbu_shipping_advice_no=$.businessNumberService.generateByCode("esbu_shipping_advice_no");
        lines=rows[i].line.rows //明细数据
        logmsg("lines:"+lines)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            //明细校验
            logmsg("lines:"+lines[0].project_name)
            logmsg("lines:"+lines[0].qty)
            if (common.isNullOrEmpty(lines[j].product_name)){
                throw '货物名称不能为空;'
            }
            if (common.isNullOrEmpty(lines[j].qty)){
                throw '件数不能为空;'
            }
            if (common.isNullOrEmpty(lines[j].source_location_name)){
                throw '发货地名称不能为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map[lines[j].source_location_name]) {
                    //没有此类数据
                    check_map[lines[j].source_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[j].source_location_name).findAll();
                }
                check_list = check_map[lines[j].source_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == lines[j].source_location_name) {
                        lines[j].source_location_id=check_list[n].id
                        lines[j].source_location_name=check_list[n].name
                        lines[j].source_location_description=check_list[n].description
                        lines[j].source_location_contact=check_list[n].contact__name
                        lines[j].source_location_phone=check_list[n].contact__phone
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '系统中不存在的发货地:'+lines[j].source_location_name
                }
            }
            if (common.isNullOrEmpty(lines[j].dest_location_name)){
                throw '收货地名称不能为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map[lines[j].dest_location_name]) {
                    //没有此类数据
                    check_map[lines[j].dest_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[j].dest_location_name).findAll();
                }
                check_list = check_map[lines[j].dest_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == lines[j].dest_location_name) {
                        lines[j].dest_location_id=check_list[n].id
                        lines[j].dest_location_name=check_list[n].name
                        lines[j].dest_location_description=check_list[n].description
                        lines[j].dest_location_contact=check_list[n].contact__name
                        lines[j].dest_location_phone=check_list[n].contact__phone
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '系统中不存在的收货地:'+lines[j].dest_location_name
                }
            }
        }
        try {
            insert_map.put("header",row)
            var lines_map=common.hashMap()
            lines_map.put("rows",lines)
            insert_map.put("line",lines_map)
            $.queryService.insert("tm_esbu_shipping_advice_query", insert_map)
        } catch (e) {
            // logmsg("=======e====" + e);
            // logmsg("=======e1====" + e.msg);
            // logmsg("=======e2====" + e._row_num);
            if (!_isNullOrEmpty(e._row_num)) {
                message+='第'+(e._row_num)+'行发货通知'+e.msg;
            }else {
                message+='发货通知号为'+row.esbu_shipping_advice_no+'的发货通知'+e;
            }
        }
    }
    //头校验
    if (common.isNullOrEmpty(row.project_code)){
        throw '项目号不能为空;'
    }
    if (common.isNullOrEmpty(row.project_name)){
        throw '项目名称不能为空;'
    }if (common.isNullOrEmpty(row.customer)){
        throw '客户简称不能为空;'
    }
    if (common.isNullOrEmpty(row.business_type)){
        throw '业务类型不能为空;'
    }
    if (common.isNullOrEmpty(row.order_type)){
        throw '订单类型不能为空;'
    }
    if (common.isNullOrEmpty(row.early_pickup_date)){
        throw '预计提货日期不能为空;'
    }
    var company_list=$.queryService.select("md_clearing_company_query").eq("code",row.new_ac_set).findAll()
    if (company_list.length<=0){
        throw '填写的账套['+row.new_ac_set+"]不正确,请检查"
    }
    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}

//国际储能发货通知导入功能
actions.esbu_oversea_shipping_advice_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)

    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+common.toJson(row))
        row.esbu_shipping_advice_no=$.businessNumberService.generateByCode("esbu_shipping_advice_no");
        lines=rows[i].line.rows //明细数据
        logmsg("lines:"+lines)
        var check_map=common.hashMap()
        var _row_nums = null;
        //头校验
        if (common.isNullOrEmpty(row.transport_mode)){
            throw '运输方式不能为空;'
        }
        if (common.isNullOrEmpty(row.cost_center)){
            throw '成本中心不能为空;'
        }
        if (common.isNullOrEmpty(row.business_type)){
            throw '业务类型不能为空;'
        }
        if (common.isNullOrEmpty(row.order_type)){
            throw '订单类型不能为空;'
        }
        var company_list=$.queryService.select("md_clearing_company_query").eq("code",row.new_ac_set).findAll()
        if (company_list.length<=0){
            throw '填写的账套['+row.new_ac_set+"]不正确,请检查"
        }
        var source_port_check = $.queryService.select("md_port_query").and("upper(name)='" + row.port_of_source_location_name.toUpperCase() + "'").findAll("id","name");
        if(source_port_check.size() <= 0){
            throw '系统中不存在的港口:'+row.port_of_source_location_name
        }else {
            row.port_of_source_location_id = source_port_check[0].id;
            row.port_of_source_location_name = source_port_check[0].name;
        }
        var dest_port_check = $.queryService.select("md_port_query").and("upper(name)='" + row.port_of_dest_location_name.toUpperCase() + "'").findAll("id","name");
        if(dest_port_check.size() <= 0){
            throw '系统中不存在的港口:'+row.port_of_dest_location_name
        }else {
            row.port_of_dest_location_id= dest_port_check[0].id;
            row.port_of_dest_location_name = dest_port_check[0].name;
        }
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            //明细校验
            logmsg("lines:"+lines[0].project_name)
            logmsg("lines:"+lines[0].qty)
            if (common.isNullOrEmpty(lines[j].product_name)){
                throw '货物名称不能为空;'
            }
            if (common.isNullOrEmpty(lines[j].qty)){
                throw '件数不能为空;'
            }
            if (common.isNullOrEmpty(lines[j].source_location_name)){
                throw '发货地名称不能为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map[lines[j].source_location_name]) {
                    //没有此类数据
                    check_map[lines[j].source_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[j].source_location_name).findAll();
                }
                check_list = check_map[lines[j].source_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == lines[j].source_location_name) {
                        lines[j].source_location_id=check_list[n].id
                        lines[j].source_location_name=check_list[n].name
                        lines[j].source_location_description=check_list[n].description
                        lines[j].source_location_contact=check_list[n].contact__name
                        lines[j].source_location_phone=check_list[n].contact__phone
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '系统中不存在的发货地:'+lines[j].source_location_name
                }
            }
            if (common.isNullOrEmpty(lines[j].dest_location_name)){
                //throw '收货地名称不能为空;'
            }else{
                var check_list = common.arrayList();
                if (!check_map[lines[j].dest_location_name]) {
                    //没有此类数据
                    check_map[lines[j].dest_location_name] = $.queryService.select("md_location_with_contact_query").eq("name",lines[j].dest_location_name).findAll();
                }
                check_list = check_map[lines[j].dest_location_name];
                var check_flag = true;
                for (var n = 0; n < check_list.length; n++) {
                    if (check_list[n].name == lines[j].dest_location_phone) {
                        lines[j].dest_location_id=check_list[n].id
                        lines[j].dest_location_name=check_list[n].name
                        lines[j].dest_location_description=check_list[n].description
                        lines[j].dest_location_contact=check_list[n].contact__name
                        lines[j].dest_location_phone=check_list[n].contact__phone
                        check_flag = false;
                        break;
                    }
                }
                if (check_flag) {
                    throw '系统中不存在的收货地:'+lines[j].dest_location_name
                }
            }
        }
        try {
            insert_map.put("header",row)
            var lines_map=common.hashMap()
            lines_map.put("rows",lines)
            insert_map.put("line",lines_map)
            $.queryService.insert("tm_esbu_shipping_advice_query", insert_map)
        } catch (e) {
            // logmsg("=======e====" + e);
            // logmsg("=======e1====" + e.msg);
            // logmsg("=======e2====" + e._row_num);
            if (!_isNullOrEmpty(e._row_num)) {
                message+='第'+(e._row_num)+'行发货通知'+e.msg;
            }else {
                message+='发货通知号为'+row.esbu_shipping_advice_no+'的发货通知'+e;
            }
        }
    }

    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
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
