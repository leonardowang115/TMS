function logmsg(msg){
    common.getLogger("********scp_basedata.js********").info(msg)
}
eventHandlers.insert_ship_schedule_query_before = function ($, event) {
    var data = event.data.data;
    var header=data.header
    header.id=$.businessNumberService.generateByCode("ship_schedule_id");

    if (common.isNullOrEmpty(header.shipping_company_id)){
        throw '船公司标识不能为空'
    }
    else{
        var list=$.queryService.select("vessel").eq("vessel_xid",header.shipping_company_id).findAll("imo_number");
        if (list.length<=0){
            throw '船公司标识填写不正确;'
        }
        else{
            header.scac=list[0].imo_number;
        }
    }
    if (common.isNullOrEmpty(header.port_of_departure_name)){
        throw '起运港名称不能为空;'
    }
    else{
        var list=$.queryService.select("portQuery").eq("location_xid",header.port_of_departure_name).findAll("attribute7");
        if (list.length<=0){
            throw '起运港名称写不正确;'
        }
        else{
            header.port_of_departure_code=list[0].attribute7;
        }
    }
    if (common.isNullOrEmpty(header.port_of_destination_name)){
        throw '目的港名称不能为空;'
    }
    else{
        var list=$.queryService.select("portQuery").eq("location_xid",header.port_of_destination_name).findAll("attribute7");
        if (list.length<=0){
            throw '目的港名称填写不正确;'
        }
        else{
            header.port_of_destination_code=list[0].attribute7;
        }
    }
    if (common.isNullOrEmpty(header.scac)){
        throw 'SCAC不能为空;'
    }
    if (common.isNullOrEmpty(header.port_of_departure_code)){
        throw '起运港代码不能为空;'
    }

    if (common.isNullOrEmpty(header.port_of_destination_code)){
        throw '目的港代码不能为空;'
    }
    if( header.port_of_departure_code == header.port_of_destination_code){
        throw'目的港代码和起运港代码不能相同'
    }


}
//删除前判断
actions.ship_schedule_delete = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var item=null
    rows.forEach(function(row){
        item= $.queryService.select("ship_schedule").eq("id",row.id).findAll("whether_subscribed")[0]
        if(item.whether_subscribed == 1){
            throw'存在订阅状态为是的不能删除'
        }else{
            $.queryService.delete("ship_schedule").eq("id",row.id).execute()
        }

    })

}
//船期查询字符转大写
function shipScheduleUpper(header) {
    header.shipping_company_id=header.shipping_company_id==null?null:header.shipping_company_id.toUpperCase();  //船公司标识
    header.port_of_departure_name=header.port_of_departure_name==null?null:header.port_of_departure_name.toUpperCase();  //起运港名称
    header.port_of_destination_name=header.port_of_destination_name==null?null:header.port_of_destination_name.toUpperCase();  //目的港名称
}

eventHandlers.update_ship_schedule_before = function ($, event) {
    var data = event.data.data;
    var header=data.header
    if (common.isNullOrEmpty(header.scac)){
        throw 'SCAC不能为空;'
    }
    if (common.isNullOrEmpty(header.port_of_departure_code)){
        throw '起运港代码不能为空;'
    }

    if (common.isNullOrEmpty(header.port_of_destination_code)){
        throw '目的港代码不能为空;'
    }
    if( header.port_of_departure_code == header.port_of_destination_code){
        throw'目的港代码和起运港代码不能相同'
    }

}