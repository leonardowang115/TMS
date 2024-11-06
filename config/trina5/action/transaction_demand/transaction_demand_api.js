function logmsg(msg) {
    common.getLogger("**********transaction_demand_api.js**********").info(msg);
}
//运力需求反馈接口方法
common.build_transaction_demand = function($,datas){
    logmsg("=======build_transaction_demand=======" + datas)
    var json_data = common.arrayList();
    datas.forEach(function(data){
        var lines=$.queryService.select("tm_transaction_demand_line_query").eq("transaction_demand_no",data.transaction_demand_no).findAll()
            lines=create_transaction_demand_lines($,lines)
        var c_map = common.hashMap(
            "syncIdentifier",data.push_srm_flag=='1'?"U":(data.push_srm_flag=='2'?'D':'I'),  //同步标识
            "tms_id",data.transaction_demand_no, //TMS运力需求单号
            "source_demand",data.data_source, //需求来源
            "execute_bu",data.execute_bu, //执行BU
            "total_recruitment_amount",data.total_recruitment_amount, //合计招标量
            "transport_type",data.transportation_type, //运输类型
            "transportation_requirements ",data.transportation_requirements, //运输要求
            "channel",data.channel, //销售类型
            "is_attachment",data.is_attachment_bidding, //是否附件招标
            "project_code",data.project_id, //项目代码
            "project_name",data.project_code, //项目
            "expected_recruitment_volume",data.expected_recruitment_volume, //预计招标总量
            "attribute1",'', //预留字段1
            "attribute2",'', //预留字段2
            "attribute3",'', //预留字段3
            "attribute4",'', //预留字段4
            "lines",lines //明细信息
        )
        json_data.add(c_map)
    })
    logmsg("=====装车计划接口参数为========" + json_data)
    var json = common.toJson(json_data)
    return json
}
//组装运单明细数据
function create_transaction_demand_lines($,lines) {
    var list=common.arrayList()
    lines.forEach(function (line) {
        var map=common.hashMap()
        map.put("line_id",line.id)//明细行ID
        map.put("line_no",line.so)//
        map.put("source_location_id ",line.so_line_no)//
        map.put("source_location_name",line.customer)//
        map.put("source_location_description",line.gpi_no)//
        map.put("product_name",line.customer_pi_number)//
        map.put("equipment",line.whse_id)//
        map.put("packing_specification",line.put_away_zone)//
        map.put("number",line.warehouse)//
        map.put("unit",line.sour__description)//
        map.put("max_equipment",line.early_pickup_date)//
        map.put("hs_code",line.actual_arrival_time)//
        map.put("usd",line.lot_no)//
        map.put("product_weight",line.qty)//
        map.put("port_of_source_location_id",line.pallets)//
        map.put("port_of_dest_location_id",line.dest__location_xid)//
        map.put("port_of_source_location_id",line.dest__description)//
        map.put("port_of_dest_location_name",line.remark)//
        map.put("dest_location_id",line.packaged_item_xid)//
        map.put("dest_location_name",line.power)//
        map.put("dest_location_description",line.dest__attribute2)//
        map.put("is_highspeed",line.dest__attribute3)//
        map.put("inco_term",line.dest__attribute3)//
        map.put("transit_start_date",line.dest__attribute3)//
        map.put("transit_end_date",line.dest__attribute3)//
        map.put("service_time",line.dest__attribute3)//
        map.put("delivery_time",line.dest__attribute3)//
        map.put("require_etd",line.dest__attribute3)//
        map.put("require_eta",line.dest__attribute3)//
        map.put("require_eta_site",line.dest__attribute3)//
        map.put("remark",line.dest__attribute3)//
        map.put("technology_attachments",line.dest__attribute3)//
        map.put("attachments",line.dest__attribute3)//
        list.add(map)
    })
    return list
}
