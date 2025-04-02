function logmsg(msg) {
    common.getLogger("**********transaction_demand.js**********").info(msg);
}
//国内运力需求导入功能
actions.inland_transaction_demand_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)

    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var lines_tdl_map=common.hashMap() ;
    var updateList = common.arrayList();

    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+row)
        row.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        lines=rows[i].lines.rows //明细数据
        logmsg("lines:"+lines)
        logmsg("-----lines-----:"+lines.length)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            logmsg("=======transportation_type====" + row.transportation_type);
            logmsg("=======equipment_name====" + lines[j].equipment_name);
            //导入校验
            var equipment_type_box_list=common.arrayList();
            logmsg("========row.transportation_type=="+row.transportation_type)
            if (row.transportation_type=='整箱') {
                equipment_type_box_list=$.queryService.select("md_equipment_box_query").eq("code",lines[j].equipment_name).findAll()
                if(equipment_type_box_list.length<=0){
                    throw '运输类型为整箱时,车型/箱型只能为具体箱型'
                }

            }
            var equipment_type_truck_list=common.arrayList();
            if (row.transportation_type=='按车') {
                logmsg("========equipment_type_truck_list=="+lines[0].equipment_name)
                equipment_type_truck_list=$.queryService.select("md_equipment_truck_query").eq("code",lines[j].equipment_name).findAll()
                logmsg("========equipment_type_truck_list=="+equipment_type_truck_list)
                if(equipment_type_truck_list.length<=0){
                    throw '运输类型为按车时,车型/箱型只能为具体车型'
                }
            }
            if (row.transportation_type=='按托') {
                if( lines[j].equipment_name != '公路按托' && lines[j].equipment_name != '公铁按托' &&lines[j].equipment_name != '公水按托'){
                    throw '运输类型为按托时,车型/箱型只能为公路按托/公铁按托'
                }
            }
            if (row.transportation_type=='LCL') {
                if(lines[j].equipment_name!='LCL'){
                    throw '运输类型为LCL时,车型/箱型只能为LCL'
                }
            }else if(row.transportation_type=='AIR'){
                if(lines[j].equipment_name!='AIR'){
                    throw '运输类型为AIR时,车型/箱型只能为AIR'
                }
            }
        }
        try{

            insert_map.put("header",row)
            var lines_map=common.hashMap()
            lines_map.put("rows",lines)
            insert_map.put("lines",lines_map)
            $.queryService.insert("tm_transaction_demand_query", insert_map)
            for (var k = 0; k < lines.length; k++){
                logmsg("=======dest_list====" + lines[k].dest_location_name)
                var dest_list=$.queryService.select("md_location").eq("name",lines[k].dest_location_name).findAll();
                var source_list=$.queryService.select("md_location").eq("name",lines[k].source_location_name).findAll();
                logmsg("=======dest_list====" +dest_list.length)
                if (dest_list.length<=0){
                    throw '目的地名称：'+lines[k].dest_location_name+'在系统中查不到，请维护后导入'
                }
                if (source_list.length<=0){
                    throw '起始地名称：'+lines[k].source_location_name+'在系统中查不到，请维护后导入'
                }
                if(lines[k].is_high_speed=='是'){
                    lines_tdl_map.put("is_high_speed","1")
                }else{
                    lines_tdl_map.put("is_high_speed","0")
                }

                logmsg("=======dest_list====" + dest_list[0].description)
                lines_tdl_map.put("source_location_description",source_list[0].description)
                lines_tdl_map.put("dest_location_description",dest_list[0].description)
                lines_tdl_map.put("dest_location_id",dest_list[0].id)
                lines_tdl_map.put("source_location_id",source_list[0].id)
                lines_tdl_map.put("id",lines[k].id)
                lines_tdl_map.put("version",lines[k].version)
                updateList.add(lines_tdl_map);
                if(updateList.length>0){
                    $.queryService.batchUpdate("tm_transaction_demand_line", updateList,"dest_location_description","source_location_description","is_high_speed","source_location_id","dest_location_id")
                }
            }
        } catch (e) {
            // logmsg("=======e====" + e);
            // logmsg("=======e1====" + e.msg);
            // logmsg("=======e2====" + e._row_num);
            if (!_isNullOrEmpty(e._row_num)) {
                message+='第'+(e._row_num)+'行运力需求'+e.msg;
            }else {
                message+='运力需求号为'+row.transaction_demand_no+'的运力需求'+e;
            }
        }
    }
    //运力需求导入检验


    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}
//国际运力需求导入功能
actions.oversea_transaction_demand_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)

    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var lines_tdl_map=common.hashMap() ;
    var updateList = common.arrayList();

    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+row)
        row.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        lines=rows[i].lines.rows //明细数据
        logmsg("lines:"+lines)
        logmsg("-----lines-----:"+lines.length)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            logmsg("=======transportation_type====" + row.transportation_type);
            logmsg("=======equipment_name====" + lines[j].equipment_name);
            //导入校验
            var equipment_type_box_list=common.arrayList();
            logmsg("========row.transportation_type=="+row.transportation_type)
            if (row.transportation_type=='整箱') {
                equipment_type_box_list=$.queryService.select("md_equipment_box_query").eq("code",lines[j].equipment_name).findAll()
                if(equipment_type_box_list.length<=0){
                    throw '运输类型为整箱时,车型/箱型只能为具体箱型'
                }

            }
            var equipment_type_truck_list=common.arrayList();
            if (row.transportation_type=='按车') {
                equipment_type_truck_list=$.queryService.select("md_equipment_truck_query").eq("code",lines[j].equipment_name).findAll()
                logmsg("========equipment_type_truck_list=="+equipment_type_truck_list)
                if(equipment_type_truck_list.length<=0){
                    throw '运输类型为整车时,车型/箱型只能为具体车型'
                }
            }
            if (row.transportation_type=='按托') {
                if( lines[j].equipment_name != '公路按托' && lines[j].equipment_name != '公铁按托' &&lines[j].equipment_name != '公水按托'){
                    throw '运输类型为按托时,车型/箱型只能为公路按托/公铁按托'
                }
            }
            if (row.transportation_type=='LCL') {
                if(lines[j].equipment_name!='LCL'){
                    throw '运输类型为LCL时,车型/箱型只能为LCL'
                }
            }else if(row.transportation_type=='AIR'){
                if(lines[j].equipment_name!='AIR'){
                    throw '运输类型为AIR时,车型/箱型只能为AIR'
                }
            }
        }
        try{

            insert_map.put("header",row)
            var lines_map=common.hashMap()
            lines_map.put("rows",lines)
            insert_map.put("lines",lines_map)
            $.queryService.insert("tm_transaction_demand_query", insert_map)
            for (var k = 0; k < lines.length; k++){
                logmsg("=======dest_list====" + lines[k].dest_location_name)
                var dest_list=$.queryService.select("md_location").eq("name",lines[k].dest_location_name).findAll();
                var source_list=$.queryService.select("md_location").eq("name",lines[k].source_location_name).findAll();
                logmsg("=======dest_list====" +dest_list.length)
                if (dest_list.length<=0){
                    throw '目的地名称：'+lines[k].dest_location_name+'在系统中查不到，请维护后导入'
                }
                if (source_list.length<=0){
                    throw '起始地名称：'+lines[k].source_location_name+'在系统中查不到，请维护后导入'
                }
                if(lines[k].is_high_speed=='是'){
                    lines_tdl_map.put("is_high_speed","1")
                }else{
                    lines_tdl_map.put("is_high_speed","0")
                }
                logmsg("=======dest_list====" + dest_list[0].description)
                lines_tdl_map.put("source_location_description",source_list[0].description)
                lines_tdl_map.put("dest_location_description",dest_list[0].description)
                lines_tdl_map.put("dest_location_id",dest_list[0].id)
                lines_tdl_map.put("source_location_id",source_list[0].id)
                lines_tdl_map.put("id",lines[k].id)
                lines_tdl_map.put("version",lines[k].version)
                updateList.add(lines_tdl_map);
                if(updateList.length>0){
                    $.queryService.batchUpdate("tm_transaction_demand_line", updateList,"dest_location_description","source_location_description","is_high_speed","dest_location_id","source_location_id","dest_location_id")
                }
            }
        } catch (e) {
            // logmsg("=======e====" + e);
            // logmsg("=======e1====" + e.msg);
            // logmsg("=======e2====" + e._row_num);
            if (!_isNullOrEmpty(e._row_num)) {
                message+='第'+(e._row_num)+'行运力需求'+e.msg;
            }else {
                message+='运力需求号为'+row.transaction_demand_no+'的运力需求'+e;
            }
        }
    }
    //运力需求导入检验


    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}

//国际支架运力需求导入功能
actions.tbu_oversea_transaction_demand_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)

    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var lines_tdl_map=common.hashMap() ;
    var updateList = common.arrayList();

    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+row)
        row.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        lines=rows[i].lines.rows //明细数据
        logmsg("lines:"+lines)
        logmsg("-----lines-----:"+lines.length)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            logmsg("=======transportation_type====" + row.transportation_type);
            logmsg("=======equipment_name====" + lines[j].equipment_name);
            //导入校验
            var equipment_type_box_list=common.arrayList();
            logmsg("========row.transportation_type=="+row.transportation_type)
            if (row.transportation_type=='整箱') {
                equipment_type_box_list=$.queryService.select("md_equipment_box_query").eq("code",lines[j].equipment_name).findAll()
                if(equipment_type_box_list.length<=0){
                    throw '运输类型为整箱时,箱型只能为具体箱型'
                }

            }
            if (row.transportation_type=='LCL') {
                if(lines[j].equipment_name!='LCL'){
                    throw '运输类型为LCL时,箱型只能为LCL'
                }
            }else if(row.transportation_type=='AIR'){
                if(lines[j].equipment_name!='AIR'){
                    throw '运输类型为AIR时,箱型只能为AIR'
                }
            }
        }
        try{

            insert_map.put("header",row)
            var lines_map=common.hashMap()
            lines_map.put("rows",lines)
            insert_map.put("lines",lines_map)
            $.queryService.insert("tm_transaction_demand_query", insert_map)
            for (var k = 0; k < lines.length; k++){
                logmsg("=======dest_list====" + lines[k].dest_location_name)
                var dest_list=$.queryService.select("md_location").eq("name",lines[k].dest_location_name).findAll();
                var source_list=$.queryService.select("md_location").eq("name",lines[k].source_location_name).findAll();
                logmsg("=======dest_list====" +dest_list.length)
                if (dest_list.length<=0){
                    throw '目的地名称：'+lines[k].dest_location_name+'在系统中查不到，请维护后导入'
                }
                if (source_list.length<=0){
                    throw '起始地名称：'+lines[k].source_location_name+'在系统中查不到，请维护后导入'
                }
                if(lines[k].is_high_speed=='是'){
                    lines_tdl_map.put("is_high_speed","1")
                }else{
                    lines_tdl_map.put("is_high_speed","0")
                }
                logmsg("=======dest_list====" + dest_list[0].description)
                lines_tdl_map.put("source_location_description",source_list[0].description)
                lines_tdl_map.put("dest_location_description",dest_list[0].description)
                lines_tdl_map.put("dest_location_id",dest_list[0].id)
                lines_tdl_map.put("source_location_id",source_list[0].id)
                lines_tdl_map.put("id",lines[k].id)
                lines_tdl_map.put("version",lines[k].version)
                updateList.add(lines_tdl_map);
                if(updateList.length>0){
                    $.queryService.batchUpdate("tm_transaction_demand_line", updateList,"dest_location_description","source_location_description","is_high_speed","dest_location_id","source_location_id")
                }
            }
        } catch (e) {
            if (!_isNullOrEmpty(e._row_num)) {
                message+='第'+(e._row_num)+'行运力需求'+e.msg;
            }else {
                message+='运力需求号为'+row.transaction_demand_no+'的运力需求'+e;
            }
        }
    }
    //运力需求导入检验


    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}
//支架国内运力需求导入功能
actions.tbu_inland_transaction_demand_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)
    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var lines_tdl_map=common.hashMap() ;
    var updateList = common.arrayList();

    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+row)
        row.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        lines=rows[i].lines.rows //明细数据
        logmsg("lines:"+lines)
        logmsg("-----lines-----:"+lines.length)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
            logmsg("=======transportation_type====" + row.transportation_type);
            logmsg("=======equipment_name====" + lines[j].equipment_name);
            //导入校验
            var equipment_type_box_list=common.arrayList();
            logmsg("========row.transportation_type=="+row.transportation_type)
            if (row.transportation_type=='整箱') {
                equipment_type_box_list=$.queryService.select("md_equipment_box_query").eq("code",lines[j].equipment_name).findAll()
                if(equipment_type_box_list.length<=0){
                    throw '运输类型为整箱时,车型/箱型只能为具体箱型'
                }

            }
            var equipment_type_truck_list=common.arrayList();
            if (row.transportation_type=='按车') {
                logmsg("========equipment_type_truck_list=="+lines[0].equipment_name)
                equipment_type_truck_list=$.queryService.select("md_equipment_truck_query").eq("code",lines[j].equipment_name).findAll()
                logmsg("========equipment_type_truck_list=="+equipment_type_truck_list)
                if(equipment_type_truck_list.length<=0){
                    throw '运输类型为按车时,车型/箱型只能为具体车型'
                }
            }
            if (row.transportation_type=='按托') {
                if( lines[j].equipment_name != '公路按托' && lines[j].equipment_name != '公铁按托' &&lines[j].equipment_name != '公水按托'){
                    throw '运输类型为按托时,车型/箱型只能为公路按托/公铁按托'
                }
            }
        }
        try{

            insert_map.put("header",row)
            var lines_map=common.hashMap()
            lines_map.put("rows",lines)
            insert_map.put("lines",lines_map)
            $.queryService.insert("tm_transaction_demand_query", insert_map)
            for (var k = 0; k < lines.length; k++){
                logmsg("=======dest_list====" + lines[k].dest_location_name)
                var dest_list=$.queryService.select("md_location").eq("name",lines[k].dest_location_name).findAll();
                var source_list=$.queryService.select("md_location").eq("name",lines[k].source_location_name).findAll();
                logmsg("=======dest_list====" +dest_list.length)
                if (dest_list.length<=0){
                    throw '目的地名称：'+lines[k].dest_location_name+'在系统中查不到，请维护后导入'
                }
                if (source_list.length<=0){
                    throw '起始地名称：'+lines[k].source_location_name+'在系统中查不到，请维护后导入'
                }
                if(lines[k].is_high_speed=='是'){
                    lines_tdl_map.put("is_high_speed","1")
                }else{
                    lines_tdl_map.put("is_high_speed","0")
                }
                logmsg("=======dest_list====" + dest_list[0].description)
                lines_tdl_map.put("source_location_description",source_list[0].description)
                lines_tdl_map.put("dest_location_description",dest_list[0].description)
                lines_tdl_map.put("dest_location_id",dest_list[0].id)
                lines_tdl_map.put("source_location_id",source_list[0].id)
                lines_tdl_map.put("id",lines[k].id)
                lines_tdl_map.put("version",lines[k].version)
                updateList.add(lines_tdl_map);
                if(updateList.length>0){
                    $.queryService.batchUpdate("tm_transaction_demand_line", updateList,"dest_location_description","source_location_description","is_high_speed","source_location_id","dest_location_id")
                }
            }
        } catch (e) {
            // logmsg("=======e====" + e);
            // logmsg("=======e1====" + e.msg);
            // logmsg("=======e2====" + e._row_num);
            if (!_isNullOrEmpty(e._row_num)) {
                message+='第'+(e._row_num)+'行运力需求'+e.msg;
            }else {
                message+='运力需求号为'+row.transaction_demand_no+'的运力需求'+e;
            }
        }
    }
    //运力需求导入检验


    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}

// 运力需求新增明细复制打开
actions.transaction_demand_open_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var datas=$.queryService.select("tm_transaction_demand_line").eq("transaction_demand_no",row.transaction_demand_no).findAll()
    logmsg("----------datas------"+datas)
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'transaction_demand_data',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'transaction_demand_data.showDialog',
        'rawEventData': 'data'
    }))
}

actions.transaction_demand = function($,namespace, request, response) {
    logmsg("==========exw_register_truck===========");
    var aux = request.body.aux;
    var rows = aux.rows;
    var transaction_demand_no = rows[0].transaction_demand_no;
    $.queryService.delete("tm_transaction_demand_line").eq("transaction_demand_no", transaction_demand_no).execute();
    var transaction_demand_data = aux.transaction_demand_data.rows;
    var transaction_demand_list = common.arrayList();
    logmsg("==========aux===========" + aux.transaction_demand_data.rows);
    logmsg("=========transaction_demand_data===========" + transaction_demand_data.length)
    var i=1;
    transaction_demand_data.forEach(function (item) {
        var insert_map = common.hashMap()

        insert_map.put("transaction_demand_no", transaction_demand_no)
        var transaction_demand_line_no = transaction_demand_no + '-' + common.PrefixInteger((i++),4);
        insert_map.put("transaction_demand_line_no", transaction_demand_line_no)
        insert_map.put("source_location_name", item.source_location_name)
        insert_map.put("source_location_description", item.source_location_description)
        insert_map.put("equipment_name", item.equipment_name)
        insert_map.put("equipment_code", item.equipment_code)
        insert_map.put("tender_quantity", item.tender_quantity)
        insert_map.put("packaging_specifications", item.packaging_specifications)
        insert_map.put("quantity", item.quantity)
        insert_map.put("unit", item.unit)
        insert_map.put("hs_code", item.hs_code)
        insert_map.put("estimated_value_of_goods", item.estimated_value_of_goods)
        insert_map.put("weight", item.weight)
        insert_map.put("is_high_speed", item.is_high_speed)
        insert_map.put("dest_location_name", item.dest_location_name)
        insert_map.put("dest_location_description", item.dest_location_description)
        insert_map.put("inco_term", item.inco_term)
        insert_map.put("start_time", item.start_time)
        insert_map.put("end_time",item.end_time)
        insert_map.put("delivery_time", item.delivery_time)
        insert_map.put("quantity_of_goods", item.quantity_of_goods)
        insert_map.put("max_model", item.max_model)
        insert_map.put("require_etd",item.require_etd)
        insert_map.put("require_eta_port", item.require_eta_port)
        insert_map.put("require_eta_site", item.require_eta_site)
        insert_map.put("label", item.label)
        insert_map.put("remark", item.remark)

        transaction_demand_list.add(insert_map)
    })

   logmsg("==========transaction_demand_list===========" + common.toJson(transaction_demand_list))
    $.queryService.batchInsert("tm_transaction_demand_line",transaction_demand_list);
    response.message='新增成功'
}


//运力需求同步SRM按钮
actions.transaction_demand_action= function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    // common.transaction_demand_result($,rows)
    // response.message = respData;
    try {
        var respData = common.transaction_demand_result($, rows);
        response.message = respData;
    } catch (error) {
        logmsg("Error in transaction_demand_action: " + error.message);
        response.message = error.message;
    }
}
/*运力需求同步SRM接口日志生成的方法*/
common.transaction_demand_result=function ($,rows) {
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"build_transaction_demand",rows);
    logmsg("返回结果为"+result)
    var resultData=common.build_transaction_demand_information($,rows)
    var respData = common.hashMap()
    var data=JSON.parse(result).data
    var transaction_demand_no_list=common.arrayList()
    rows.forEach(function (item){
        transaction_demand_no_list.add(item.transaction_demand_no)
    })
    logmsg("==========transaction_demand_no_list===========" + transaction_demand_no_list)

    logmsg("返回结果为----"+common.toJson(data))
        if (data.code=="0000"){
            respData.put("code",'200');
            respData.put("Message",'调用成功');
            //更新状态
            $.queryService.createUpdate("tm_transaction_demand").eq("transaction_demand_no", transaction_demand_no_list[0])
                .set("status", "INITIATED")
                .set("push_srm_flag","1")
                .update()
            common.insertInterfaceLogCommon ($,"tm_srm_interface_log","build_transaction_demand","运力需求同步接口",resultData,respData,"SRM")

            return respData
        }
        if (data.code!="0000"){
            respData.put("code","400");
            respData.put("Message",'调用失败:'+data.message);
            common.insertInterfaceLogCommon ($,"tm_srm_interface_log","build_transaction_demand","运力需求同步接口",resultData,respData,"SRM")

            return respData
       }


}

//运力需求取消SRM按钮
actions.transaction_demand_cancel_action= function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    // common.transaction_demand_cancel_result($,rows)
    //     response.message = "取消成功";
    try {
        var respData = common.transaction_demand_cancel_result($, rows);
        response.message = respData;
    } catch (error) {
        logmsg("Error in transaction_demand_action: " + error.message);
        response.message = error.message;
    }
}
common.transaction_demand_cancel_result=function ($,rows) {
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"build_transaction_demand",rows);
    var resultData=common.build_transaction_demand_information($,rows)
    var respData = common.hashMap()
    var data=JSON.parse(result).data
    var transaction_demand_no_list=common.arrayList()
    logmsg("返回结果为----"+common.toJson(data))
    rows.forEach(function (item){
        transaction_demand_no_list.add(item.transaction_demand_no)
    })
    logmsg("==========transaction_demand_no_list===========" + transaction_demand_no_list)
    logmsg("==========code===========" + data.code)
        if (data.code=="0000"){
            //更新状态
            respData.put("code",'200');
            respData.put("Message",'推送成功');
            logmsg("==========transaction_demand_no_list1===========" + transaction_demand_no_list[0])

            $.queryService.createUpdate("tm_transaction_demand").eq("transaction_demand_no",transaction_demand_no_list[0])
                .set("status", "CANCELLED")
                .set("push_srm_flag","0").update()
            common.insertInterfaceLogCommon ($,"tm_srm_interface_log","build_transaction_demand","运力需求同步接口",resultData,respData,"SRM")
            return respData
        }
        if (data.code!="0000"){
            respData.put("code","400");
            respData.put("Message",'推送失败:'+data.message);
            common.insertInterfaceLogCommon ($,"tm_srm_interface_log","build_transaction_demand","运力需求同步接口",resultData,respData,"SRM")
            return respData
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