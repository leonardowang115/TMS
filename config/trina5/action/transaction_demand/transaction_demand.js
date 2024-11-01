function logmsg(msg) {
    common.getLogger("**********transaction_demand.js**********").info(msg);
}
//运力需求导入功能
actions.transaction_demand_batch_import = function ($,ns,request, response) {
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
        logmsg("row+++++++++:"+row)
        row.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        lines=rows[i].lines.rows //明细数据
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
        }
            try {
                insert_map.put("header",row)
                var lines_map=common.hashMap()
                lines_map.put("rows",lines)
                insert_map.put("lines",lines_map)
                $.queryService.insert("tm_transaction_demand_query", insert_map)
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
    transaction_demand_data.forEach(function (line) {
        var insert_map = common.hashMap()
        insert_map.put("transaction_demand_no", rows[0].transaction_demand_no)
        insert_map.put("source_location_name", rows[0].source_location_name)
        insert_map.put("equipment_id", rows[0].equipment_id)
        insert_map.put("equipment_code", rows[0].equipment_code)
        insert_map.put("tender_quantity", rows[0].tender_quantity)
        insert_map.put("max_model", rows[0].max_model)
        insert_map.put("packaging_specifications", rows[0].packaging_specifications)
        insert_map.put("quantity", rows[0].quantity)
        insert_map.put("unit", rows[0].unit)
        insert_map.put("hs_code", rows[0].hs_code)
        insert_map.put("estimated_value_of_goods", rows[0].estimated_value_of_goods)
        insert_map.put("weight", rows[0].weight)
        insert_map.put("equipment_id", rows[0].equipment_id)
        insert_map.put("equipment_code", rows[0].equipment_code)
        insert_map.put("equipment_code", rows[0].equipment_code)
        insert_map.put("is_high_speed", rows[0].is_high_speed)
        insert_map.put("dest_location_description", rows[0].dest_location_description)
        insert_map.put("inco_term", rows[0].inco_term)
        insert_map.put("start_time", rows[0].start_time)
        insert_map.put("end_time",rows[0].end_time)
        insert_map.put("delivery_time", rows[0].delivery_time)
        insert_map.put("quantity_of_goods", rows[0].quantity_of_goods)
        insert_map.put("max_model", rows[0].max_model)
        insert_map.put("require_etd",rows[0].require_etd)
        insert_map.put("require_eta_port", rows[0].require_eta_port)
        insert_map.put("require_eta_site", rows[0].require_eta_site)
        insert_map.put("label", rows[0].label)
        insert_map.put("remark", rows[0].remark)
        transaction_demand_list.add(insert_map)
    })
    $.queryService.batchInsert("tm_transaction_demand_line",transaction_demand_list);

}