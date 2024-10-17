function logmsg(msg) {
    common.getLogger("**********update_tms_shipment.js**********").info(msg);
}
//进度更新
actions.tms_shipment_event_update = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))
    //检查勾选运单的节点以及填写信息是否正确
    common.check_event_update_params($,rows,aux)
    //更新运单节点信息
    common.update_tms_shipment_event($,rows,aux)
    response.message='更新成功'
}
//检查勾选运单的节点以及填写信息是否正确
common.check_event_update_params=function ($,rows,aux) {
    //检查节点信息是否正确填写
    common.check_aux_info($,aux,rows)
    //判断当前运单是否可以更新此节点
    var shipment_type=rows[0].shipment_type
    rows.forEach(function (row) {
        if (row.shipment_type!=shipment_type){
            throw '请勾选运单类型一致的运单进行更新'
        }
        if (row.order_type=='国内支架'){
            if (aux.event_code=='truck_vehicle_dispatching' && !common.isNullOrEmpty(row.current_node)){
                throw '运单号为'+row.shipment_xid+"的节点不为空,不能更新派车节点"
            }else if(aux.event_code=='truck_arrive' && row.current_node!='truck_vehicle_dispatching'){
                throw '运单号为'+row.shipment_xid+"的节点不为派车,不能更新已到厂节点"
            }else if(aux.event_code=='truck_departure' && row.current_node!='truck_arrive'){
                throw '运单号为'+row.shipment_xid+"的节点不为已到厂,不能更新已离厂节点"
            }else if(aux.event_code=='report' && (row.current_node!='truck_departure' && row.current_node!='report')){
                throw '运单号为'+row.shipment_xid+"的节点为"+row.current_node_label+",不能更新在途上报节点"
            }else if(aux.event_code=='truck_entry' && (row.current_node!='report')){
                throw '运单号为'+row.shipment_xid+"的节点为"+row.current_node_label+",不能更新进港(到目的地)节点"
            }else if(aux.event_code=='sign' && (row.current_node!='truck_entry')){
                throw '运单号为'+row.shipment_xid+"的节点为"+row.current_node_label+",不能更新已签收节点"
            }
        }else if(row.order_type=='国际支架'){
            if (row.shipment_type=='2'){
                //拖车段
                if (aux.event_code=='truck_vehicle_dispatching' && !common.isNullOrEmpty(row.current_node)){
                    throw '运单号为'+row.shipment_xid+"的节点不为空,不能更新派车节点"
                }else if(aux.event_code=='empty_equipment_dispatched' && row.current_node!='truck_vehicle_dispatching'){
                    throw '运单号为'+row.shipment_xid+"的节点不为派车,不能更新已提空箱节点"
                }else if(aux.event_code=='truck_arrive' && row.current_node!='empty_equipment_dispatched'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已提空箱,不能更新已到厂节点"
                }else if(aux.event_code=='truck_departure' && row.current_node!='truck_arrive'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已到厂,不能更新已离厂节点"
                }else if(aux.event_code=='truck_entry' && row.current_node!='truck_departure'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已离厂,不能更新进港(到目的地)节点"
                }
            }else if(row.shipment_type=='3'){
                //海运段
                if(aux.event_code=='truck_entry' && row.current_node!=null){
                    throw '运单号为'+row.shipment_xid+"的节点不为空,不能更新进港(到目的地)节点"
                }else if(aux.event_code=='loaded_on_vessel' && row.current_node!='truck_entry'){
                    throw '运单号为'+row.shipment_xid+"的节点不为进港(到目的地),不能更新装船完成节点"
                }else if(aux.event_code=='vessel_departure' && row.current_node!='loaded_on_vessel'){
                    throw '运单号为'+row.shipment_xid+"的节点不为装船完成,不能更新开船节点"
                }else if(aux.event_code=='vessel_arrival' && row.current_node!='vessel_departure'){
                    throw '运单号为'+row.shipment_xid+"的节点不为开船,不能更新到达目的港节点"
                }else if(aux.event_code=='customs_clearance' && row.current_node!='vessel_arrival'){
                    throw '运单号为'+row.shipment_xid+"的节点不为到达目的港,不能更新清关完成节点"
                }else if(aux.event_code=='out_gate' && row.current_node!='customs_clearance'){
                    throw '运单号为'+row.shipment_xid+"的节点不为清关完成,不能更新已提重箱节点"
                }else if(aux.event_code=='empty_committed' && row.current_node!='out_gate'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已提重箱,不能更新已还箱节点"
                }
            }else if(row.shipment_type=='1'){
                //国际直达
                if (aux.event_code=='truck_vehicle_dispatching' && !common.isNullOrEmpty(row.current_node)){
                    throw '运单号为'+row.shipment_xid+"的节点不为空,不能更新派车节点"
                }else if(aux.event_code=='empty_equipment_dispatched' && row.current_node!='truck_vehicle_dispatching'){
                    throw '运单号为'+row.shipment_xid+"的节点不为派车,不能更新已提空箱节点"
                }else if(aux.event_code=='truck_arrive' && row.current_node!='empty_equipment_dispatched'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已提空箱,不能更新已到厂节点"
                }else if(aux.event_code=='truck_departure' && row.current_node!='truck_arrive'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已到厂,不能更新已离厂节点"
                }else if(aux.event_code=='truck_entry' && (row.current_node!='truck_departure' && row.current_node!='report')){
                    throw '运单号为'+row.shipment_xid+"的节点不为已离厂或在途上报,不能更新进港(到目的地)节点"
                }else if(aux.event_code=='report' && (row.current_node!='truck_departure' && row.current_node!='report')){
                    throw '运单号为'+row.shipment_xid+"的节点不为已离厂或在途上报,不能更新在途上报节点"
                }else if(aux.event_code=='loaded_on_vessel' && row.current_node!='truck_entry'){
                    throw '运单号为'+row.shipment_xid+"的节点不为进港(到目的地),不能更新装船完成节点"
                }else if(aux.event_code=='vessel_departure' && row.current_node!='loaded_on_vessel'){
                    throw '运单号为'+row.shipment_xid+"的节点不为装船完成,不能更新开船节点"
                }else if(aux.event_code=='vessel_arrival' && row.current_node!='vessel_departure'){
                    throw '运单号为'+row.shipment_xid+"的节点不为开船,不能更新到达目的港节点"
                }else if(aux.event_code=='customs_clearance' && row.current_node!='vessel_arrival'){
                    throw '运单号为'+row.shipment_xid+"的节点不为到达目的港,不能更新清关完成节点"
                }else if(aux.event_code=='out_gate' && row.current_node!='customs_clearance'){
                    throw '运单号为'+row.shipment_xid+"的节点不为清关完成,不能更新已提重箱节点"
                }else if(aux.event_code=='empty_committed' && row.current_node!='out_gate'){
                    throw '运单号为'+row.shipment_xid+"的节点不为已提重箱,不能更新已还箱节点"
                }
            }else{
                throw '运单号为'+row.shipment_xid+"的运单类型暂不能更新节点信息"
            }

        }else{
            throw '运单号为'+row.shipment_xid+"的订单类型错误，请检查"
        }
    })
}
common.check_aux_info=function ($,aux,rows) {
    if (aux.event_code=='truck_vehicle_dispatching'){
        //派车节点
        if (common.isNullOrEmpty(aux.car_no)){
            throw '车牌号必填'
        }
        rows.forEach(function (row){
            if (row.order_type=='国内支架'){
                if (common.isNullOrEmpty(aux.driver)){
                    throw '司机姓名及身份证必填'
                }else if(common.isNullOrEmpty(aux.driver_phone)){
                    throw '司机电话必填'
                }
            }
        })
    }else if(aux.event_code=='empty_equipment_dispatched'){
        if (common.isNullOrEmpty(aux.container_no)){
            throw '箱号必填'
        }
        if (common.isNullOrEmpty(aux.seal_no)){
            throw '封号必填'
        }
        if (common.isNullOrEmpty(aux.pick_up_location)){
            throw '提空箱地点必填'
        }
        if (common.isNullOrEmpty(aux.lifting_empty_box_time)){
            throw '提空箱时间必填'
        }/*else{
            //已提空箱节点的提空箱时间不能早于派车节点的预计到厂时间
            rows.forEach(function (row){
                if (row.expected_arrival_factory_time && new Date(aux.lifting_empty_box_time).getTime()<new Date(row.expected_arrival_factory_time).getTime()){
                    throw row.shipment_xid+'的提空箱时间不能早于预计到厂时间'
                }
            })

        }*/
    }else if(aux.event_code=='truck_arrive'){
        if (common.isNullOrEmpty(aux.actual_arrival_time)){
            throw '实际到厂时间必填'
        }else{
            //已到厂节点的实际到厂时间不能早于已提空箱节点的预计到厂时间
            rows.forEach(function (row){
                if (row.shipment_type=='1'){
                    /*if (row.expected_arrival_factory_time && new Date(aux.actual_arrival_time).getTime()<new Date(row.expected_arrival_factory_time).getTime()){
                        throw row.shipment_xid+'的实际到厂时间不能早于预计到厂时间'
                    }*/
                }else if(row.shipment_type=='2'){
                    if (row.lifting_empty_box_time && new Date(aux.actual_arrival_time).getTime()<new Date(row.lifting_empty_box_time).getTime()){
                        throw row.shipment_xid+'的实际到厂时间不能早于提空箱时间'
                    }
                }
            })
        }
    }else if(aux.event_code=='truck_departure'){
        if (common.isNullOrEmpty(aux.actual_departure_time)){
            throw '实际离厂时间必填'
        }else{
            rows.forEach(function (row){
                if (row.actual_arrival_time && new Date(aux.actual_departure_time).getTime()<new Date(row.actual_arrival_time).getTime()){
                    throw row.shipment_xid+'的实际离厂时间不能早于实际到厂时间'
                }
            })
        }
    }else if(aux.event_code=='report'){
        if (common.isNullOrEmpty(aux.expected_arrive_time)){
            throw '预计到达时间必填'
        }/*else{
            rows.forEach(function (row){
                if (row.actual_departure_time && new Date(aux.expected_arrive_time).getTime()<new Date(row.actual_departure_time).getTime()){
                    throw row.shipment_xid+'的预计到达时间不能早于实际离厂时间'
                }
            })
        }*/
    }else if(aux.event_code=='truck_entry'){
        if (common.isNullOrEmpty(aux.actual_arrive_time)){
            throw '实际到达时间必填'
        }else{
            rows.forEach(function (row){
                if (row.actual_departure_time && new Date(aux.actual_arrive_time).getTime()<new Date(row.actual_departure_time).getTime()){
                    throw row.shipment_xid+'的实际到达时间不能早于实际离厂时间'
                }
            })
        }
    }else if(aux.event_code=='sign'){
        if (common.isNullOrEmpty(aux.sign_time)){
            throw '签收日期必填'
        }else{
            rows.forEach(function (row){
                if (row.actual_arrive_time && new Date(aux.sign_time).getTime()<new Date(row.actual_arrive_time).getTime()){
                    throw row.shipment_xid+'的签收时间不能早于实际到达时间'
                }
            })
        }
    }else if(aux.event_code=='loaded_on_vessel'){
        if (common.isNullOrEmpty(aux.completion_loading_time)){
            throw '实际装船完成时间必填'
        }else{
            rows.forEach(function (row){
                if (row.actual_arrive_time && new Date(aux.completion_loading_time).getTime()<new Date(row.actual_arrive_time).getTime()){
                    throw row.shipment_xid+'的实际装船完成时间不能早于实际到达时间'
                }
            })
        }
        if (common.isNullOrEmpty(aux.expected_sail_time)){
            throw '预计开船时间必填'
        }/*else{
            if (new Date(aux.completion_loading_time).getTime()<new Date(aux.expected_sail_time).getTime()){
                throw '预计开船时间不能早于实际装船完成时间'
            }
        }*/
    }else if(aux.event_code=='vessel_departure'){
        if (common.isNullOrEmpty(aux.actual_sail_time)){
            throw '实际开船时间必填'
        }else{
            rows.forEach(function (row){
                if (row.completion_loading_time && new Date(aux.actual_sail_time).getTime()<new Date(row.completion_loading_time).getTime()){
                    throw row.shipment_xid+'的实际开船时间不能早于实际装船完成时间'
                }
            })
        }
        if (common.isNullOrEmpty(aux.expect_arrival_dest_port_time)){
            throw '预计到港时间必填'
        }
    }else if(aux.event_code=='vessel_arrival'){
        if (common.isNullOrEmpty(aux.actual_arrival_dest_port_time)){
            throw '实际到港时间必填'
        }else{
            rows.forEach(function (row){
                if (row.actual_sail_time && new Date(aux.actual_arrival_dest_port_time).getTime()<new Date(row.actual_sail_time).getTime()){
                    throw row.shipment_xid+'的实际到港时间不能早于实际开船时间'
                }
            })
        }
    }else if(aux.event_code=='customs_clearance'){
        if (common.isNullOrEmpty(aux.customs_clearance_time)){
            throw '实际清关时间必填'
        }else{
            rows.forEach(function (row){
                if (row.actual_arrival_dest_port_time && new Date(aux.customs_clearance_time).getTime()<new Date(row.actual_arrival_dest_port_time).getTime()){
                    throw row.shipment_xid+'的实际清关时间不能早于实际到港时间'
                }
            })
        }
    }else if(aux.event_code=='out_gate'){
        if (common.isNullOrEmpty(aux.lifting_box_time)){
            throw '提重箱时间必填'
        }else{
            rows.forEach(function (row){
                if (row.customs_clearance_time && new Date(aux.lifting_box_time).getTime()<new Date(row.customs_clearance_time).getTime()){
                    throw row.shipment_xid+'的提重箱时间不能早于实际清关时间'
                }
            })
        }
    }else if(aux.event_code=='empty_committed'){
        if (common.isNullOrEmpty(aux.return_box_time)){
            throw '实际还箱时间必填'
        }else{
            rows.forEach(function (row){
                if (row.lifting_box_time && new Date(aux.return_box_time).getTime()<new Date(row.lifting_box_time).getTime()){
                    throw row.shipment_xid+'的实际还箱时间不能早于提重箱时间'
                }
            })
        }
    }
}
//进度更新-更新运单节点信息
common.update_tms_shipment_event=function ($,rows,aux) {
    //构造更新map
    var update_map=common.hashMap()
    update_map.put("current_node",aux.event_code)
    //存放运单号
    var shipment_gid_list=common.arrayList()
    //要插入的节点明细
    var event_list=common.arrayList()
    if (aux.event_code=='truck_vehicle_dispatching'){
        //派车节点
        update_map.put("car_no",aux.car_no)
        update_map.put("driver",aux.driver)
        update_map.put("driver_phone",aux.driver_phone)
        update_map.put("expected_arrival_factory_time",aux.expected_arrival_factory_time)
        //国际更新拖车段时候，需要把车牌号、司机、司机电话、预计到厂时间更新到对应其他段上
        common.update_other_segments($,rows,aux)
    }else if(aux.event_code=='empty_equipment_dispatched'){
        //已提空箱节点
        update_map.put("container_no",aux.container_no)
        update_map.put("seal_no",aux.seal_no)
        update_map.put("pick_up_location",aux.pick_up_location)
        update_map.put("lifting_empty_box_time",aux.lifting_empty_box_time)
        //国际更新拖车段时候，需要把箱号、封号、提空箱地点、提空箱时间更新到对应其他段上
        common.update_other_segments($,rows,aux)
    }else if(aux.event_code=='truck_arrive'){
        //已到厂节点
        update_map.put("actual_arrival_time",aux.actual_arrival_time)
        update_map.put("expected_leave_factory_time",aux.expected_leave_factory_time)
    }else if(aux.event_code=='truck_departure'){
        //已离厂节点
        update_map.put("actual_departure_time",aux.actual_departure_time)
    }else if(aux.event_code=='report'){
        //在途上报节点
        update_map.put("report_time",aux.report_time)
        update_map.put("report_location",aux.report_location)
        update_map.put("report_explain",aux.report_explain)
        update_map.put("expected_arrive_time",aux.expected_arrive_time)
    }else if(aux.event_code=='truck_entry'){
        //进港(到目的地)节点
        update_map.put("actual_arrive_time",aux.actual_arrive_time)
        //判断其他节点是否需要更新为此节点
        var other_sp_gid_list=common.update_other_truck_entry($,rows)
        logmsg("====同时要更新其他运单的进港节点运单号为"+other_sp_gid_list)
        shipment_gid_list.addAll(other_sp_gid_list)
    }else if(aux.event_code=='sign'){
        //已签收节点
        update_map.put("sign_time",aux.sign_time)
    }else if(aux.event_code=='loaded_on_vessel'){
        //装船完成节点
        update_map.put("completion_loading_time",aux.completion_loading_time)
    }else if(aux.event_code=='vessel_departure'){
        //开船节点
        update_map.put("actual_sail_time",aux.actual_sail_time)
    }else if(aux.event_code=='vessel_arrival'){
        //到达目的港节点
        update_map.put("actual_arrival_dest_port_time",aux.actual_arrival_dest_port_time)
    }else if(aux.event_code=='customs_clearance'){
        //清关完成节点
        update_map.put("customs_clearance_time",aux.customs_clearance_time)
    }else if(aux.event_code=='out_gate'){
        //已提重箱节点
        update_map.put("lifting_box_time",aux.lifting_box_time)
    }else if(aux.event_code=='empty_committed'){
        //已还箱节点
        update_map.put("return_box_time",aux.return_box_time)
    }
    rows.forEach(function (row) {
        //将运单一起更新
        shipment_gid_list.add(row.shipment_gid)
        var event_map=common.hashMap()
        for (var key in update_map){
            if (!common.isNullOrEmpty(update_map[key])){
                event_map.put(key,update_map[key])
            }
        }
        event_map.put("shipment_gid",row.shipment_gid)
        //记录节点明细
        event_list.add(event_map)
    })
    logmsg("=========节点明细为"+common.toJson(event_list))
    if (event_list.length){
        $.queryService.batchInsert("tms_ship_event",event_list)
    }
    logmsg("=========要更新的运单号列表为"+shipment_gid_list)
    var update=$.queryService.createUpdate("tms_shipment").in("shipment_gid",shipment_gid_list)
    for (var key in update_map){
        if (shipment_gid_list.size()>1){
            //勾选的运单超过一条
            if (!common.isNullOrEmpty(update_map[key])){
                update.set(key,update_map[key])
            }
        }else{
            update.set(key,update_map[key])
        }
    }
    update.update()
}
//判断多段其他运单是否要一起更新进港(到目的地)节点
common.update_other_truck_entry=function ($,rows) {
    var shipment_gid_list=common.arrayList()
    //获取节点顺序的map
    var sort_map=common.hashMap()
    var list=$.queryService.select("choice").eq("category","support_node").findAll("value","seq","label")
    list.forEach(function (item) {
        sort_map.put(item.value,item.seq)
    })
    sort_map.put(null,-1)
    rows.forEach(function (row) {
        if (row.shipment_type=='2' || row.shipment_type=='3' || row.shipment_type=='4'){
           var other_list= $.queryService.select("tms_shipment").eq("order_release_gid",row.order_release_gid).ne("shipment_gid",row.shipment_gid).findAll("shipment_gid","current_node")
           other_list.forEach(function (other) {
                    if (sort_map[other.current_node]<6){
                        shipment_gid_list.add(other.shipment_gid)
                    }
           })
        }
    })
    return shipment_gid_list
}
//修改船期打开panel
actions.tms_ship_schedule_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("actual_arrive_time",null);
        map.put("completion_loading_time",null);
        map.put("expected_sail_time",null);
        map.put("actual_sail_time",null);
        map.put("expect_arrival_dest_port_time",null);
        map.put("actual_arrival_dest_port_time",null);
        map.put("customs_clearance_time",null);
        map.put("lifting_box_time",null);
        map.put("return_box_time",null);
    }else {
        map.put("actual_arrive_time",rows[0].actual_arrive_time);
        map.put("completion_loading_time",rows[0].completion_loading_time);
        map.put("expected_sail_time",rows[0].expected_sail_time);
        map.put("actual_sail_time",rows[0].actual_sail_time);
        map.put("expect_arrival_dest_port_time",rows[0].expect_arrival_dest_port_time);
        map.put("actual_arrival_dest_port_time",rows[0].actual_arrival_dest_port_time);
        map.put("customs_clearance_time",rows[0].customs_clearance_time);
        map.put("lifting_box_time",rows[0].lifting_box_time);
        map.put("return_box_time",rows[0].return_box_time);
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'ship_scheduleBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'ship_scheduleBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//修改船期确认
actions.ship_scheduleBatchUpdateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.ship_scheduleBatchUpdatePanel
    var update_map=common.hashMap()
    update_map.put("actual_arrive_time",panel.actual_arrive_time)
    update_map.put("completion_loading_time",panel.completion_loading_time)
    update_map.put("expected_sail_time",panel.expected_sail_time)
    update_map.put("actual_sail_time",panel.actual_sail_time)
    update_map.put("expect_arrival_dest_port_time",panel.expect_arrival_dest_port_time)
    update_map.put("actual_arrival_dest_port_time",panel.actual_arrival_dest_port_time)
    update_map.put("customs_clearance_time",panel.customs_clearance_time)
    update_map.put("lifting_box_time",panel.lifting_box_time)
    update_map.put("return_box_time",panel.return_box_time)
    var shipment_gid_list=common.arrayList()
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
        order_release_gid_list.add(row.order_release_gid)
    })
    logmsg("========shipment_gid_list为"+common.toJson(shipment_gid_list))
    var update = $.queryService.createUpdate("tms_shipment").in("shipment_gid",shipment_gid_list);
    for (var key in update_map) {
        if (shipment_gid_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                if (key=='actual_arrive_time'){
                    $.queryService.createUpdate("tms_shipment").in("order_release_gid",order_release_gid_list).eq("shipment_type","2").set("actual_arrive_time",update_map[key]).update()
                }
                update.set(key,update_map[key]);
            }
        }else {
            if (key=='actual_arrive_time'){
                $.queryService.createUpdate("tms_shipment").in("order_release_gid",order_release_gid_list).eq("shipment_type","2").set("actual_arrive_time",update_map[key]).update()
            }
            update.set(key,update_map[key]);
        }
    }
    update.update()
    //取到更新后的数据
    var new_list=$.queryService.select("tms_shipment").in("shipment_gid",shipment_gid_list).findAll()
    //记录修改日志
    var tms_schedile_update_list=common.write_changes($,rows,new_list)
    logmsg("====更新列表为"+common.toJson(tms_schedile_update_list))
    if (tms_schedile_update_list.length){
        $.queryService.batchInsert("tms_schedule_update_log", tms_schedile_update_list);
    }
    response.message='更新成功'
}
//获取修改记录
common.write_changes=function ($,old_list,new_list){
    var map=common.hashMap(
        "actual_arrive_time","实际到达时间",
        "completion_loading_time","实际装船完成时间",
        "expected_sail_time","预计开船时间",
        "actual_sail_time","实际开船时间",
        "expect_arrival_dest_port_time","预计到港时间",
        "actual_arrival_dest_port_time","实际到港时间",
        "customs_clearance_time","实际清关时间",
        "lifting_box_time","提重箱时间",
        "return_box_time","实际还箱时间"
    )
    var list=common.arrayList()
    old_list.forEach(function (ol){
        new_list.forEach(function (nl){
            if (ol.shipment_gid==nl.shipment_gid){
                var update_map=common.hashMap()
                var change_message=""
                //比较该运单
                map.forEach(function (key,value) {
                    update_map.put(key,nl[key])
                    if (common.isNullOrEmpty(ol[key])){
                        if (!common.isNullOrEmpty(nl[key])){
                            if (key=='actual_arrive_time'){
                                update_map.put("is_aa_time_update","1")
                            }else if(key=='completion_loading_time'){
                                update_map.put("is_cl_time_update","1")
                            }else if(key=='expect_arrival_dest_port_time'){
                                update_map.put("is_ea_dest_port_time_update","1")
                            }else if(key=='actual_arrival_dest_port_time'){
                                update_map.put("is_aa_dest_port_time_update","1")
                            }else if(key=='customs_clearance_time'){
                                update_map.put("is_cc_time_update","1")
                            }else{
                                update_map.put("is_"+key+"_update","1")
                            }
                            change_message+=value+"由空更新为"+common.formatDateTime(nl[key], "yyyy-MM-dd")+";"
                        }
                    }else{
                        if (common.isNullOrEmpty(nl[key])){
                            if (key=='actual_arrive_time'){
                                update_map.put("is_aa_time_update","1")
                            }else if(key=='completion_loading_time'){
                                update_map.put("is_cl_time_update","1")
                            }else if(key=='expect_arrival_dest_port_time'){
                                update_map.put("is_ea_dest_port_time_update","1")
                            }else if(key=='actual_arrival_dest_port_time'){
                                update_map.put("is_aa_dest_port_time_update","1")
                            }else if(key=='customs_clearance_time'){
                                update_map.put("is_cc_time_update","1")
                            }else{
                                update_map.put("is_"+key+"_update","1")
                            }
                            change_message+=value+"由"+common.formatDateTime(ol[key], "yyyy-MM-dd")+"更新为空;"
                        }else if(common.formatDateTime(ol[key], "yyyy-MM-dd").toString()!=common.formatDateTime(nl[key], "yyyy-MM-dd").toString()){
                            if (key=='actual_arrive_time'){
                                update_map.put("is_aa_time_update","1")
                            }else if(key=='completion_loading_time'){
                                update_map.put("is_cl_time_update","1")
                            }else if(key=='expect_arrival_dest_port_time'){
                                update_map.put("is_ea_dest_port_time_update","1")
                            }else if(key=='actual_arrival_dest_port_time'){
                                update_map.put("is_aa_dest_port_time_update","1")
                            }else if(key=='customs_clearance_time'){
                                update_map.put("is_cc_time_update","1")
                            }else{
                                update_map.put("is_"+key+"_update","1")
                            }
                            change_message+=value+"由"+common.formatDateTime(ol[key], "yyyy-MM-dd")+"更新为"+common.formatDateTime(nl[key], "yyyy-MM-dd"+";")
                        }
                    }
                })
                update_map.put("shipment_gid",nl.shipment_gid)
                update_map.put("change_message",change_message)
                update_map.put("insert_user",$.userName)
                if(!common.isNullOrEmpty(change_message)){
                    list.add(update_map)
                }
            }
        })
    })
    return list

}
//运单-打开船期修改记录
actions.shipScheduleUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var list=$.queryService.select("tms_schedule_update_log").eq("shipment_gid",row.shipment_gid).orderBy("insert_date", "DESC").findAll();
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'ScheduleUpdateOpenPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'ScheduleUpdateOpenPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//国际运单批量更新打开panel
actions.tms_oversea_shipment_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;

    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("car_no",null);
        map.put("driver",null);
        map.put("driver_phone",null);
        map.put("container_no",null);
        map.put("seal_no",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'overseaShipmentBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'overseaShipmentBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}

//国际运单更新确认
actions.overseaShipmentBatchUpdateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.overseaShipmentBatchUpdatePanel
    logmsg("====panel"+common.toJson(panel))
    var update_map=common.hashMap()
    update_map.put("car_no",panel.car_no)
    update_map.put("driver",panel.driver)
    update_map.put("driver_phone",panel.driver_phone)
    update_map.put("container_no",panel.container_no)
    update_map.put("seal_no",panel.seal_no)
    var shipment_gid_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
    })
    logmsg("========shipment_gid_list为"+common.toJson(shipment_gid_list))
    var update = $.queryService.createUpdate("tms_shipment").in("shipment_gid",shipment_gid_list);
    for (var key in update_map) {
        if (shipment_gid_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
            }
        }else {
            update.set(key,update_map[key]);
        }
    }
    update.update()
    response.message='更新成功'
}

//上传pod文件的方法
actions.upload_pod_file = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var file=aux.pod_file
    var shipment_gid_list=common.arrayList()
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
        order_release_gid_list.add(row.order_release_gid)
    })
    //查询其他段运单
    var other_sp_gid_list=$.queryService.select("tms_shipment").in("order_release_gid",order_release_gid_list).notIn("shipment_gid",shipment_gid_list).findAll("shipment_gid")
    if (other_sp_gid_list.length){
        other_sp_gid_list.forEach(function (other_sp){
            shipment_gid_list.add(other_sp.shipment_gid)
        })
    }
    logmsg("===上传pod的运单号为"+shipment_gid_list)
    $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
        .set("pod_file", file)
        .set("pod_upload_time", common.now())
        .update()
    //同步更新到结算单上
    var settlement_gid_list=common.arrayList()
    shipment_gid_list.forEach(function (shipment_gid){
        var list=$.queryService.select("tms_settlement").eq("shipment_gid",shipment_gid).findAll("shipment_gid")
        if (list.length){
            settlement_gid_list.add(list[0].shipment_gid)
        }
    })
    if (settlement_gid_list.length){
        //同步更新到结算单上
        $.queryService.createUpdate("tms_settlement").in("shipment_gid", settlement_gid_list)
            .set("pod_file", file)
            .set("pod_upload_time", common.now())
            .update()
    }
    response.message = '上传成功'
}
//国际运单-提单上传
actions.bill_of_lading_upload = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var file=aux.pod_file
    var bl_no_hashset=new java.util.HashSet();
    var shipment_gid_list=common.arrayList()
    rows.forEach(function (row) {
        bl_no_hashset.add(row.bl_no)
        shipment_gid_list.add(row.shipment_gid)
    })
    var bl_no_arrayList=common.arrayList()
    bl_no_hashset.forEach(function (bl_no) {
        bl_no_arrayList.add(bl_no)
    })
    logmsg("=======提单号列表为"+bl_no_arrayList)
    var shipment_list=$.queryService.select("tms_shipment").in("bl_no",bl_no_arrayList).notIn("shipment_gid",shipment_gid_list).findAll("shipment_gid")
    logmsg("=======其他的运单号列表为"+shipment_list)
    shipment_list.forEach(function (shipment) {
        shipment_gid_list.add(shipment.shipment_gid)
    })
    $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
        .set("pod_file", file)
        .set("pod_upload_time", common.now())
        .update()
    //同步更新到结算单上
    var settlement_gid_list=common.arrayList()
    shipment_gid_list.forEach(function (shipment_gid){
        var list=$.queryService.select("tms_settlement").eq("shipment_gid",shipment_gid).findAll("shipment_gid")
        if (list.length){
            settlement_gid_list.add(list[0].shipment_gid)
        }
    })
    if (settlement_gid_list.length){
        //同步更新到结算单上
        $.queryService.createUpdate("tms_settlement").in("shipment_gid", settlement_gid_list)
            .set("pod_file", file)
            .set("pod_upload_time", common.now())
            .update()
    }
    response.message = '上传成功'
}
//国内国际pod批量下载zip压缩文件
actions.pod_batch_download = function($, namespace, request, response){
    var rows=request.body.selectedRows
    var shipment_gid_str=""
    rows.forEach(function (row){
        shipment_gid_str+=row.shipment_gid+"|"
    })
    shipment_gid_str=shipment_gid_str.substring(0, shipment_gid_str.length-1)
    logmsg("===运单号列表为"+shipment_gid_str)
    var total=shipment_gid_str.split("|").length
    for (var i = 0; i < total-1; i++) {
        shipment_gid_str=shipment_gid_str.replace("|", "$")
    }
    var url = "/handler/tms_shipment_pod_download?"+shipment_gid_str;
    response.code = "open";
    response.data = {
        url: url
    }
}
//支架运单-物流确认
actions.logistics_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipment_gid_list=common.arrayList()
    var f_lcl_shipment_gid_list=common.arrayList()
    var f_air_shipment_gid_list=common.arrayList()
    var d_shipment_gid_list=common.arrayList()
    var c_lcl_shipment_gid_list=common.arrayList()
    var c_air_shipment_gid_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
        if (row.order_type=='国内支架' && row.current_node!='sign'){
            //国内运单已签收才能物流确认
            throw row.shipment_xid+"节点为已签收才能确认,请检查"
        }
        if (row.inco_term_gid && row.inco_term_gid.indexOf("F")==0){
            if (row.equipment_group_gid == 'TRINA.LCL'){
                //拼柜
                f_lcl_shipment_gid_list.add(row.shipment_gid)
            }else if(row.equipment_group_gid == 'TRINA.AIR'){
                //空运
                f_air_shipment_gid_list.add(row.shipment_gid)
            }
        }else if(row.inco_term_gid && row.inco_term_gid.indexOf("D")==0){
            if (row.equipment_group_gid == 'TRINA.LCL' || row.equipment_group_gid == 'TRINA.AIR'){
                //拼柜或者空运
                d_shipment_gid_list.add(row.shipment_gid)
            }
        }else if(row.inco_term_gid && row.inco_term_gid.indexOf("C")==0){
            if (row.equipment_group_gid == 'TRINA.LCL'){
                //拼柜
                c_lcl_shipment_gid_list.add(row.shipment_gid)
            }else if(row.equipment_group_gid == 'TRINA.AIR'){
                //空运
                c_air_shipment_gid_list.add(row.shipment_gid)
            }
        }

    })
    //都更新为确认状态
    $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
        .set("confirm","物流确认")
        .set("user_defined1_icon_gid", "TRINA.BS_CONFIRMED")
        .set("user_defined1_user", $.userName)
        .set("user_defined1_time", common.now())
        .update()
    common.check_update_current_node($,f_lcl_shipment_gid_list,"loaded_on_vessel")
    common.check_update_current_node($,f_air_shipment_gid_list,"已起飞")
    common.check_update_current_node($,d_shipment_gid_list,"sign")
    common.check_update_current_node($,c_lcl_shipment_gid_list,"vessel_arrival")
    common.check_update_current_node($,c_air_shipment_gid_list,"已降落")

    //判断是否要生成结算单
    var base_manage_list=$.queryService.select("tms_base_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
    common.generate_settlement($,shipment_gid_list,base_manage_list)
    // response.message='确认成功'
}
//支架运单-物流取消确认
actions.logistics_confirm_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipment_gid_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
    })
    //取消确认
    $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
        .set("user_defined1_icon_gid", null)
        .set("user_defined1_time", null)
        .update()
    common.remove_settlement($,shipment_gid_list)
    response.message='取消确认成功'
}

//支架运单-项目经理确认
actions.project_manager_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipment_gid_list=common.arrayList()
    var confirm = '项目经理确认';
    logmsg("====rows为"+common.toJson(rows))
    var base_manage_list=$.queryService.select("tms_base_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
        if (row.order_type == '国际支架') {
          confirm = '运营确认';
        }else{
            var flag=true;
            base_manage_list.forEach(function (item){
                if (item.des==row.business_type){
                    flag=false;
                }
            })
            if (flag){
                //表示业务类型不在其中,报错
                throw '运单号:'+row.shipment_xid+"的业务类型:"+row.business_type+"未在参数管理中配置,不能进行项目经理确认;"
            }
        }
    })
    //都更新为确认状态
    $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
        .set("confirm",confirm)
        .set("user_defined2_icon_gid", "TRINA.BS_CONFIRMED")
        .set("user_defined2_user", $.userName)
        .set("user_defined2_time", common.now())
        .update()
    //判断是否要生成结算单
    common.generate_settlement($,shipment_gid_list,base_manage_list)
    // response.message='确认成功'
}
//支架运单-项目经理取消确认
actions.project_manager_confirm_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipment_gid_list=common.arrayList()
    rows.forEach(function (row) {
        shipment_gid_list.add(row.shipment_gid)
    })
    //取消确认
    $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
        .set("user_defined2_icon_gid", null)
        .set("user_defined2_time", null)
        .update()
    //删除对应的结算单
    common.remove_settlement($,shipment_gid_list)
    response.message='取消确认成功'
}
//退回到订单
actions.back_to_order_release = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row) {
        order_release_gid_list.add(row.order_release_gid)
    })
    var shipments=$.queryService.select("tms_shipment").in("order_release_gid",order_release_gid_list).findAll("shipment_gid","user_defined1_icon_gid","user_defined2_icon_gid","order_type","shipment_xid","send_meandate_time")
    var shipment_gid_list=common.arrayList()
    shipments.forEach(function (shipment) {
        shipment_gid_list.add(shipment.shipment_gid)
        if (shipment.user_defined1_icon_gid=='TRINA.BS_CONFIRMED'){
            throw "运单["+shipment.shipment_xid+"]物流已确认，不能退回"
        }else if(shipment.user_defined2_icon_gid=='TRINA.BS_CONFIRMED'){
            throw "运单["+shipment.shipment_xid+"]"+(shipment.order_type=="国内支架"?"项目经理":"运营")+"已确认，不能退回"
        }else if (shipment.order_type=="国内支架" && !_isNullOrEmpty(shipment.send_meandate_time)) {
            throw "运单["+shipment.shipment_xid+"]已发送委托书，不能退回"
        }
    })
    //删除节点明细
    $.queryService.delete("tms_ship_event").in("shipment_gid",shipment_gid_list).execute();
    //删除费用明细
    $.queryService.delete("tms_shipment_cost").in("shipment_gid",shipment_gid_list).execute();
    //删除运单
    $.queryService.delete("tms_shipment").in("shipment_gid",shipment_gid_list).execute();
    //更新订单状态为取消调度
    $.queryService.createUpdate("tms_order_release").in("order_release_gid", order_release_gid_list)
        .set("user_defined2_icon_gid", "TRINA.OR_PLANNED_CANCEL").update()
    response.message='退回成功'
}

//费用录入
actions.expense_entry = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    if (aux.cost_classification=='basic'){
      throw '不能录入基础费用'
    }else if (aux.cost_classification=='difference' && rows[0].user_defined6_icon_gid != 'TRINA.SH_FIN_APPROVED') {
      throw '未审批完成，不能录入补差费用'
    }
    if(isNaN(aux.cost)){
      throw '金额必须为数字';
    }else if (aux.cost == 0) {
      throw '金额不能为0';
    }
    var settlement_cost_list=common.arrayList()
    //var shipment_gid_list_str=common.arrayList()
    var shipment_gid_list=common.arrayList()
    var cost_attribute_basemodel_map = common.get_cost_attribute($)
    logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
    rows.forEach(function (row) {
        var shipment_cost_map=common.hashMap()
        shipment_cost_map.put("shipment_gid",row.shipment_gid)
        shipment_cost_map.put("cost_classification",aux.cost_classification)
        shipment_cost_map.put("rate_item",aux.rate_item)
        shipment_cost_map.put("cost_gid",aux.cost_gid)
        shipment_cost_map.put("cost",aux.cost)
        shipment_cost_map.put("cost_remark",aux.remark)
        shipment_cost_map.put("person_responsible",aux.person_responsible)
        var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(row.cost_center)
        //成本中心属性
        logmsg("=====成本中心属性为"+cost_attribute)
        var map=common.get_cost_erp_type(aux.rate_item,cost_attribute,cost_attribute_basemodel_map,aux.cost_gid)
        logmsg("=========会计科目和erp类型的map为"+common.toJson(map))
        shipment_cost_map.put("accounting_subject",map.accounting_subject)
        shipment_cost_map.put("erp_cost_type",map.erp_cost_type)
        shipment_cost_map.put("cost_center",aux.cost_center)
        if (common.isNullOrEmpty(aux.tax_rate)){
            shipment_cost_map.put("tax_rate",map.tax_rate)  //税率
        }else{
            shipment_cost_map.put("tax_rate",aux.tax_rate)  //税率
        }
        logmsg("====费用明细为"+common.toJson(shipment_cost_map))
        settlement_cost_list.add(shipment_cost_map)
        //shipment_gid_list_str.add("'"+row.shipment_gid+"'")
        shipment_gid_list.add(row.shipment_gid)

    })
    if (settlement_cost_list.length){
        //批量插入费用明细
        $.queryService.batchInsert("tms_settlement_cost", settlement_cost_list);
    }
    //logmsg("====shipment_gid_list为"+shipment_gid_list_str.toString().replace("[","(").replace("]",")"))
    //var shipment_gid_list_str=shipment_gid_list_str.toString().replace("[","(").replace("]",")")
    //批量更新运单的基础总费用
    // var sql="UPDATE TRI_TMS_SHIPMENT ship SET total_basic_expenses=(SELECT sum(cost) FROM TRI_TMS_SHIPMENT_COST t WHERE t.SHIPMENT_GID =ship.SHIPMENT_GID) where ship.SHIPMENT_GID in "+shipment_gid_list_str
    /*var sql = "update tri_tms_settlement s set s.total_amount = (select sum(sc1.cost) from tri_tms_settlement_cost sc1 where sc1.shipment_gid = s.shipment_gid), s.total_basic_expenses = (select sum(sc2.cost) from tri_tms_settlement_cost sc2 where sc2.shipment_gid = s.shipment_gid and sc2.cost_classification = 'basic') where s.SHIPMENT_GID in " + shipment_gid_list_str;
    logmsg("=====执行的sql为"+sql)
    $.queryService.jdbcTemplate.update(sql);
    var sql2 = "UPDATE TRI_TMS_SHIPMENT s SET s.total_amount=(SELECT total_amount FROM TRI_TMS_SETTLEMENT tts WHERE tts.shipment_gid=s.SHIPMENT_GID),s.total_basic_expenses=(SELECT total_basic_expenses FROM TRI_TMS_SETTLEMENT tts WHERE tts.shipment_gid=s.SHIPMENT_GID) WHERE s.shipment_gid in " + shipment_gid_list_str;
    logmsg("=====执行的sql为"+sql2)
    $.queryService.jdbcTemplate.update(sql2);*/
    var map = common.calculateSettlementTotalCost($,shipment_gid_list);
    for (var key1 in map) {
        logmsg("=========key1=======" + key1);
        var exchange_rate_map = map.get(key1).exchange_rate_map
        var total_amount = map.get(key1).total_amount
        var total_basic_expenses = map.get(key1).total_basic_expenses
        $.queryService.createUpdate("tms_settlement")
            .eq("shipment_gid",key1)
            .set("total_amount",total_amount)
            .set("total_basic_expenses",total_basic_expenses)
            .update();
        $.queryService.createUpdate("tms_shipment")
            .eq("shipment_gid",key1)
            .set("total_amount",total_amount)
            .set("total_basic_expenses",total_basic_expenses)
            .update();
        for (var key2 in exchange_rate_map) {
            logmsg("=========key2=======" + key2);
            $.queryService.createUpdate("tms_settlement_cost")
                .eq("shipment_gid",key1)
                .eq("cost_gid",key2)
                .set("exchange_rate",exchange_rate_map.get(key2))
                .update();
        }
    }
    logmsg("=====aux为"+common.toJson(aux))
    response.message='新增成功'
}

// 国际物流做箱资料导入--派车信息+集装箱信息
actions.tms_packing_information_import = function ($,ns,request, response) {
  logmsg("==========tms_packing_information_import========start=======")
  var rows = request.getBody().selectedRows;//Excel里所有的行
  var file=request.body.aux.file  //excel文件
  logmsg("====file为"+file)
  logmsg("=======rows========" + rows);
  if (rows.size() <1) {
    throw '未读取到数据，请检查导入模板标题或信息填写是否正确'
  }
  var message='';
  var check_map1=common.hashMap(); //第一次去重map
  // 1、循环excel数据，按照提单号+提货地址(去除调拨字样)+箱型+集装箱号+箱封号+车牌号去重
  for (var i = 0; i < rows.length; i++) {
    if (rows[i].header.source_location_desc.toString().indexOf('调拨至') >= 0) {
      continue;
    }
    if (_isNullOrEmpty(rows[i].header.container_no)) {
      continue;
    }
    if (_isNullOrEmpty(rows[i].header.seal_no)) {
      continue;
    }
    if (_isNullOrEmpty(rows[i].header.car_no)) {
      continue;
    }
    if (_isNullOrEmpty(rows[i].header.equipment_group_gid)) {
      continue;
    }
    var check_str1 = rows[i].header.bl_no + rows[i].header.source_location_desc + rows[i].header.equipment_group_gid + rows[i].header.container_no + rows[i].header.seal_no + rows[i].header.car_no + rows[i].header.packing_list_no;
    if (!check_map1.get(check_str1)) {
      check_map1.put(check_str1,rows[i].header)
    }
  }
  logmsg("====check_map1"+check_map1)
  // 2、去重后分别按提单号+提货地址再次分组
  var check_map2 = common.hashMap(); //第二次去重map
  var count_check = 0;
  for (var key in check_map1) {
    var row = check_map1.get(key);
    logmsg("=======key========" + key);
    logmsg("=======row========" + row);
    var check_str2 = row.bl_no + row.source_location_desc + row.equipment_group_gid;
    if (!check_map2.get(check_str2)) {
      var check_list = common.arrayList();
      check_list.add(row);
      check_map2.put(check_str2,check_list);
    }else {
      check_map2.get(check_str2).add(row);
    }
    count_check++;
  }
  if (count_check == 0) {
    throw '未读取到数据，请检查导入模板标题或信息填写是否正确'
  }
  logmsg("=======check_map2========" + check_map2);
  // 3、按照提单号+提货地址查询拖车段/直达运输的国际支架运单数据，查询数据后，随机匹配并更新集装箱号、箱封号、车牌号数据
  var event_list=common.arrayList()
  var count = 0;
  var count_bs = 0;
  for (var key in check_map2) {
    var list = check_map2.get(key);
    logmsg("=======key========" + key);
    logmsg("=======list========" + list);
    count = count + list.length;
    if (list.length > 0) {
      // 拖车、直达运输国际支架运单
      var bs_list = $.queryService.select("tms_shipment").eq("bl_no",list[0].bl_no).eq("source_location_desc",list[0].source_location_desc).eq("equipment_group_gid",'TRINA.'+list[0].equipment_group_gid).ne("user_defined3_icon_gid","TRINA.BS_CLOSED").eq("execute_bu","支架").eq("order_type","国际支架").in("shipment_type","1,2").findAll();
      // 海运、目的地段国际支架运单
      var bs_list2 = $.queryService.select("tms_shipment").eq("bl_no",list[0].bl_no).eq("source_location_desc",list[0].source_location_desc).eq("equipment_group_gid",'TRINA.'+list[0].equipment_group_gid).ne("user_defined3_icon_gid","TRINA.BS_CLOSED").eq("execute_bu","支架").eq("order_type","国际支架").in("shipment_type","3,4").findAll();
      if (bs_list.length <= 0) {
        throw '根据提单号['+ list[0].bl_no +']、提货地址['+ list[0].source_location_desc +']和箱型['+ list[0].equipment_group_gid +']查询不到数据，或运单已被关闭'
      }else if (bs_list.length != list.length) {
        throw '根据提单号['+ list[0].bl_no +']、提货地址['+ list[0].source_location_desc +']和箱型['+ list[0].equipment_group_gid +']查询到['+ bs_list.length +']条未被关闭的运单数据，与导入文件不一致'
      }else {
        var other_bs_list = common.arrayList();
        for (var i = 0; i < bs_list.length; i++) {

          var other_ship_list = $.queryService.select("tms_shipment").eq("order_release_gid", bs_list[i].order_release_gid).in("shipment_type","3,4").findAll();

          bs_list[i].container_no = list[i].container_no;
          bs_list[i].seal_no = list[i].seal_no;
          bs_list[i].car_no = list[i].car_no;
          bs_list[i].driver = list[i].driver;
          bs_list[i].driver_phone = list[i].driver_phone;
          bs_list[i].packing_list_no = list[i].packing_list_no;
          bs_list[i].pallets = list[i].pallets;
          bs_list[i].total_gross_weight = list[i].total_gross_weight;
          bs_list[i].tare_weight = list[i].tare_weight;
          bs_list[i].total_gross_volume = list[i].total_gross_volume;
          bs_list[i].packing_file = file;
          // bs_list[i].lwh_per_pallets = list[i].lwh_per_pallets;
          if (!_isNullOrEmpty(list[i].actual_arrival_time)) {
            bs_list[i].actual_arrival_time = list[i].actual_arrival_time;
          }
          if (_isNullOrEmpty(bs_list[i].current_node) || bs_list[i].current_node=='truck_vehicle_dispatching' || bs_list[i].current_node=='empty_equipment_dispatched') {
            bs_list[i].current_node = 'empty_equipment_dispatched';
            if (!_isNullOrEmpty(list[i].actual_arrival_time)) {
              bs_list[i].current_node = 'truck_arrive';
            }
          }
          // 更新其他段运单
          for (var j = 0; j < other_ship_list.length; j++) {
            other_ship_list[j].container_no = bs_list[i].container_no;
            other_ship_list[j].seal_no = bs_list[i].seal_no;
            other_ship_list[j].car_no = bs_list[i].car_no;
            other_ship_list[j].driver = bs_list[i].driver;
            other_ship_list[j].driver_phone = bs_list[i].driver_phone;
            other_ship_list[j].actual_arrival_time = bs_list[i].actual_arrival_time;
            other_ship_list[j].packing_list_no = bs_list[i].packing_list_no;
            other_ship_list[j].pallets = bs_list[i].pallets;
            other_ship_list[j].total_gross_weight = bs_list[i].total_gross_weight;
            other_ship_list[j].total_gross_volume = bs_list[i].total_gross_volume;
            other_ship_list[j].tare_weight = bs_list[i].tare_weight;
            other_ship_list[j].packing_file = file;
            // other_ship_list[j].lwh_per_pallets = bs_list[i].lwh_per_pallets;
          }
          other_bs_list.addAll(other_ship_list);
          //派车节点
          var update_map1 = common.hashMap();
          update_map1.put("current_node","truck_vehicle_dispatching");
          update_map1.put("shipment_gid",bs_list[i].shipment_gid);
          update_map1.put("car_no",bs_list[i].car_no);
          update_map1.put("driver",bs_list[i].driver);
          update_map1.put("driver_phone",bs_list[i].driver_phone);
          //已提空箱节点
          var update_map2 = common.hashMap();
          update_map2.put("current_node","empty_equipment_dispatched");
          update_map2.put("shipment_gid",bs_list[i].shipment_gid);
          update_map2.put("container_no",bs_list[i].container_no);
          update_map2.put("seal_no",bs_list[i].seal_no);
          update_map2.put("source_location_desc",bs_list[i].source_location_desc);
          event_list.add(update_map1);
          event_list.add(update_map2);
          // 到厂
          if (!_isNullOrEmpty(list[i].actual_arrival_time)) {
            var update_map3 = common.hashMap();
            update_map3.put("current_node","truck_arrive");
            update_map3.put("shipment_gid",bs_list[i].shipment_gid);
            update_map3.put("actual_arrival_time",bs_list[i].actual_arrival_time);
            event_list.add(update_map3);
          }
        }
        bs_list.addAll(other_bs_list);
        logmsg("==========bs_list========" + bs_list);
        $.queryService.batchUpdate("tms_shipment", bs_list, "container_no", "seal_no", "car_no", "driver", "driver_phone", "actual_arrival_time", "packing_list_no", "pallets", "total_gross_weight","tare_weight", "total_gross_volume", "current_node","packing_file");
        count_bs = count_bs + bs_list.length
      }
    }
  }
  logmsg("==========event_list========" + event_list);
  // 插入事件表
  $.queryService.batchInsert("tms_ship_event",event_list)
  logmsg("==========tms_packing_information_import=========end========")
  response.code = 'none';
  response.message = '导入成功，识别有效数据['+ count +']，更新运单数据['+ count_bs +']条'
}
//更新其他段上的字段信息
common.update_other_segments=function ($,rows,aux){
    //存放运单号
    var shipment_gid_list=common.arrayList()
    var order_release_gid_list=common.arrayList()
    rows.forEach(function (row){
        shipment_gid_list.add(row.shipment_gid)
        order_release_gid_list.add(row.order_release_gid)
    })
    logmsg("========订单号列表为"+common.toJson(order_release_gid_list))
    logmsg("========运单号列表为"+common.toJson(shipment_gid_list))
    if (aux.event_code=='truck_vehicle_dispatching'){
        //为派车节点
        $.queryService.createUpdate("tms_shipment")
            .in("order_release_gid", order_release_gid_list)
            .notIn("shipment_gid",shipment_gid_list)
            .set("car_no",aux.car_no)
            .set("driver",aux.driver)
            .set("driver_phone",aux.driver_phone)
            .set("expected_arrival_factory_time",aux.expected_arrival_factory_time)
            .update()
    }else if(aux.event_code=='empty_equipment_dispatched'){
        //已提空箱节点
        $.queryService.createUpdate("tms_shipment")
            .in("order_release_gid", order_release_gid_list)
            .notIn("shipment_gid",shipment_gid_list)
            .set("container_no",aux.container_no)
            .set("seal_no",aux.seal_no)
            .set("pick_up_location",aux.pick_up_location)
            .set("lifting_empty_box_time",aux.lifting_empty_box_time)
            .update()
    }
}
//修改派车信息打开panel
actions.open_tms_update_pc_info_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    //构造数据
    var list = $.queryService.select("tms_shipment").eq("shipment_gid",row.shipment_gid).findAll("car_no","driver","driver_phone","expected_arrival_factory_time","container_no","seal_no","pick_up_location","lifting_empty_box_time");

    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'update_dispatcher_info',
        'value': list[0]
    })
    response.appendData(common.arrayList({
        'rawEventName': 'update_dispatcher_info.showDialog',
        'rawEventData': 'data'
    }))
}
//修改派车信息
actions.tms_shipment_update_dispatcher = function($,namespace, request, response) {
    var rows = request.body.aux.rows;
    var update_dispatcher_info = request.body.aux.update_dispatcher_info
    logmsg("=====修改派车信息rows"+common.toJson(rows))
    logmsg("=====修改派车信息aux"+common.toJson(update_dispatcher_info))
    var shipment_gid_list=common.arrayList()
    shipment_gid_list.add(rows[0].shipment_gid)
    if (rows[0].shipment_type=='2'){
        var other_list=$.queryService.select("tms_shipment").eq("order_release_gid",rows[0].order_release_gid).ne("shipment_gid",rows[0].shipment_gid).findAll("shipment_gid")
        if (other_list.length){
            other_list.forEach(function (other){
                shipment_gid_list.add(other.shipment_gid)
            })
        }
    }
    logmsg("=====修改派车信息运单号为"+shipment_gid_list)
    var update= $.queryService.createUpdate("tms_shipment").in("shipment_gid", shipment_gid_list)
    for (var key in update_dispatcher_info) {
        update.set(key,update_dispatcher_info[key]);
    }
    update.update()
    response.message="修改成功"
}
//国内结算单打开信息更新
actions.tms_sp_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("clearing_company",null);
        map.put("cost_center",null);
        map.put("budget_number",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'SpBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'SpBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//国内结算单更新确认
actions.SpBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var panel=aux.SpBatchUpdatePanel
    logmsg("====panel为"+common.toJson(panel))
    logmsg("====rows为"+common.toJson(rows))
    var cost_attribute_basemodel_map = common.get_cost_attribute($)
    logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
    var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(panel.cost_center)
    logmsg("====要改的成本中心属性为"+cost_attribute)
    var ids=$.queryService.select("erp_id").eq("code",panel.clearing_company).findAll("id")
    var update_map=common.hashMap()
    update_map.put("cost_center",panel.cost_center)
    update_map.put("cost_center_attribute",cost_attribute)
    update_map.put("budget_number",panel.budget_number)
    update_map.put("clearing_company",panel.clearing_company)
    update_map.put("project_id",panel.project_id)
    update_map.put("project_name",panel.project_name)
    if (ids.length){
        update_map.put("clearing_company_erp_id",ids[0].id)
    }
    var shipment_gid_list=common.arrayList()
    var order_release_gid_list=common.arrayList()
    logmsg("=====rows的长度"+rows.length)
    rows.forEach(function (row){
        logmsg("====改之前的成本中心属性为"+row.cost_center_attribute)
        logmsg("成本中心属性是否一致:"+(cost_attribute==row.cost_center_attribute))
        if (rows.length==1 || (rows.length>1 && !common.isNullOrEmpty(panel.cost_center) )){
            if (cost_attribute!=row.cost_center_attribute){
                //成本中心属性变了,费用类型需要重新匹配会计科目和erp类型
                var shipment_cost_list=$.queryService.select("tms_settlement_cost").eq("shipment_gid",row.shipment_gid).findAll()
                if (shipment_cost_list.length){
                    shipment_cost_list.forEach(function (shipment_cost){
                        var map=common.get_cost_erp_type(shipment_cost.rate_item,cost_attribute,cost_attribute_basemodel_map)
                        logmsg("====map为"+common.toJson(map))
                        shipment_cost.put("accounting_subject",map.accounting_subject)
                        shipment_cost.put("erp_cost_type",map.erp_cost_type)
                        //shipment_cost.put("tax_rate",map.tax_rate)  //税率
                    })
                    $.queryService.batchUpdate("tms_settlement_cost", shipment_cost_list,"accounting_subject","erp_cost_type")
                }
            }
        }
        shipment_gid_list.add(row.shipment_gid)
        order_release_gid_list.add(row.order_release_gid)
    })
    var update = $.queryService.createUpdate("tms_settlement").in("shipment_gid",shipment_gid_list)
    var update2 = $.queryService.createUpdate("tms_shipment").in("shipment_gid",shipment_gid_list)
    var update3 = $.queryService.createUpdate("tms_order_release").in("order_release_gid",order_release_gid_list)
    for (var key in update_map) {
        if (shipment_gid_list.size() > 1) {
            if (!common.isNullOrEmpty(update_map[key])) {
                update.set(key,update_map[key]);
                update2.set(key,update_map[key]);
                if(key!='clearing_company_erp_id'){
                    update3.set(key,update_map[key]);
                }
            }
        }else {
            update.set(key,update_map[key]);
            update2.set(key,update_map[key]);
            if(key!='clearing_company_erp_id'){
                update3.set(key,update_map[key]);
            }
        }
    }
    update.update()
    update2.update()
    update3.update()
    response.message='更新成功'
}
//生成结算单的公共方法
common.generate_settlement=function ($,shipment_gid_list,base_manage_list){
    var list=$.queryService.select("tms_shipment").in("shipment_gid", shipment_gid_list).findAll()
    var settlement_list=common.arrayList()
    var finish_shipment_gid_list=common.arrayList()
    list.forEach(function (item){
        item.insert_date=common.now()
        item.update_date=null
        item.update_user=null
        if (item.order_type=='国内支架'){
            var flag=true;
            base_manage_list.forEach(function (base){
                if (base.des==item.business_type){
                    flag=false;
                }
            })
            if (!flag && item.user_defined1_time && item.user_defined2_time){
                //业务类型在其中的,两个都确认才生成结算单
                settlement_list.add(item)
                finish_shipment_gid_list.add(item.shipment_gid)
            }else if(flag && item.user_defined1_time){
                settlement_list.add(item)
                finish_shipment_gid_list.add(item.shipment_gid)
            }
        }else if(item.order_type=='国际支架'){
            //确认状态都为已确认则生成结算单
            /*if (item.inco_term_gid && item.inco_term_gid.indexOf("D")==0  && item.user_defined1_time && item.user_defined2_time){
                settlement_list.add(item)
                finish_shipment_gid_list.add(item.shipment_gid)
            }else if(item.user_defined1_time){
                settlement_list.add(item)
                finish_shipment_gid_list.add(item.shipment_gid)
            }*/
            if (item.inco_term_gid && item.inco_term_gid.indexOf("D")==0){
                if(item.user_defined1_time && item.user_defined2_time){
                    settlement_list.add(item)
                    finish_shipment_gid_list.add(item.shipment_gid)
                }
            }else{
                if (item.user_defined1_time){
                    settlement_list.add(item)
                    finish_shipment_gid_list.add(item.shipment_gid)
                }
            }
        }
    })
    logmsg("===要生成的结算单列表为"+common.toJson(settlement_list))
    if (settlement_list.length){
        $.queryService.batchInsert("tms_settlement", settlement_list);
    }
    if (finish_shipment_gid_list.length){
        $.queryService.createUpdate("tms_shipment").in("shipment_gid", finish_shipment_gid_list)
            .set("user_defined3_icon_gid", "TRINA.BS_COMPLETED").update()
    }
}
//删除结算单
common.remove_settlement=function ($,shipment_gid_list){
    var list=$.queryService.select("tms_settlement").in("shipment_gid", shipment_gid_list).findAll()
    var delete_gid_list=common.arrayList()
    list.forEach(function (item){
        if (item.user_defined6_icon_gid=='TRINA.SER_AUDIT'){
           //处理阶段为承运商可以删除
            delete_gid_list.add(item.shipment_gid)
        }else{
            throw '运单号为'+item.shipment_xid+"的结算单的处理阶段为"+item.user_defined6_icon_gid_label+",不能取消确认"
        }
    })
    if (delete_gid_list.length){
        //删除结算单和费用明细
        $.queryService.delete("tms_settlement").in("shipment_gid", delete_gid_list).execute()
        $.queryService.delete("tms_settlement_cost").in("shipment_gid", delete_gid_list).execute()
        $.queryService.createUpdate("tms_shipment").in("shipment_gid", delete_gid_list)
            .set("user_defined3_icon_gid", "TRINA.BS_NEW").update()
    }
}
//国际提单批量下载zip压缩文件
actions.bl_batch_download = function($, namespace, request, response){
    var rows=request.body.selectedRows
    var bl_no_hashset=new java.util.HashSet();
    var shipment_gid_list=common.arrayList()
    rows.forEach(function (row) {
        bl_no_hashset.add(row.bl_no)
        shipment_gid_list.add(row.shipment_gid)
    })
    var bl_no_arrayList=common.arrayList()
    bl_no_hashset.forEach(function (bl_no) {
        bl_no_arrayList.add(bl_no)
    })
    logmsg("=======提单号列表为"+bl_no_arrayList)
    var shipment_list=$.queryService.select("tms_shipment").in("bl_no",bl_no_arrayList).notIn("shipment_gid",shipment_gid_list).findAll("shipment_gid")
    logmsg("=======其他的运单号列表为"+shipment_list)
    shipment_list.forEach(function (shipment) {
        shipment_gid_list.add(shipment.shipment_gid)
    })
    //根据运单号查询他们的文件
    /*var pod_file_list=$.queryService.select("tms_shipment").in("shipment_gid",shipment_gid_list).findAll("pod_file")
    var pod_file=""
    pod_file_list.forEach(function (item){
        pod_file+=item.pod_file+"|"
    })
    pod_file=pod_file.substring(0, pod_file.length-1)
    logmsg("===提单批量下载pod_file为"+pod_file)
    var total=pod_file.split("|").length
    for (var i = 0; i < total-1; i++) {
        pod_file=pod_file.replace("|", "$")
    }
    var url = "/handler/tms_shipment_pod_download?"+pod_file;*/
    var shipment_gid_str=""
    shipment_gid_list.forEach(function (row){
        shipment_gid_str+=row+"|"
    })
    shipment_gid_str=shipment_gid_str.substring(0, shipment_gid_str.length-1)
    logmsg("===运单号列表为"+shipment_gid_str)
    var total=shipment_gid_str.split("|").length
    for (var i = 0; i < total-1; i++) {
        shipment_gid_str=shipment_gid_str.replace("|", "$")
    }
    var url = "/handler/tms_shipment_pod_download?"+shipment_gid_str;
    response.code = "open";
    response.data = {
        url: url
    }
}

//修改项目经理
actions.change_project_manager = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))

    var project_manager_label = aux.project_manager_label;
    var project_manager_value = aux.project_manager_value;

    var bs_gid_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      bs_gid_list.add(rows[i].shipment_gid);
    }
    $.queryService.createUpdate("tms_shipment").in("shipment_gid",bs_gid_list).set("project_manager",project_manager_value).update();
    $.queryService.createUpdate("tms_settlement").in("shipment_gid",bs_gid_list).set("project_manager",project_manager_value).update();

    response.message='更新成功'
}

//FOB修改承运商
actions.fob_change_serv = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))

    var location_xid = aux.location_xid;
    var location_gid = "TRINA."+aux.location_xid;

    var or_gid_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      or_gid_list.add(rows[i].order_release_gid);
    }
    var list=$.queryService.select("tms_shipment").in("order_release_gid",or_gid_list).findAll()
    if (list.length){
        throw '勾选的订单存在已生成运单的订单,请检查'
    }else{
        $.queryService.createUpdate("tms_order_release").in("order_release_gid",or_gid_list).set("servprov_xid",location_xid).set("servprov_gid",location_gid).update()
    }
    response.message='更新成功'
}
//结算单打开批量更新税率
actions.tms_tax_rate_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("tax_rate",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'taxRateBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'taxRateBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//批量更新税率更新
actions.taxRateBatchUpdateSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var tax_rate=aux.SpBatchUpdatePanel.tax_rate
    if (common.isNullOrEmpty(tax_rate)){
        throw '税率不能为空'
    }else if(isNaN(tax_rate)){
        throw '必须填写数字'
    }else if(tax_rate<0){
        throw '必须大于0'
    }else if(tax_rate>1){
        throw '必须小于1'
    }
    var settle_cost_list=common.arrayList()
    rows.forEach(function (row){
        settle_cost_list.add(row.id)
    })
    $.queryService.createUpdate("tms_settlement_cost").in("id", settle_cost_list)
        .set("tax_rate", tax_rate).update()
    response.message='更新成功'
}


//结算单打开批量更新成本中心
actions.tms_cost_center_BatchUpdateOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux=request.body.aux
    if (aux.selectAll){
        throw '该功能不支持全选操作'
    }
    var map = common.hashMap();
    if (rows.length > 1) {
        map.put("cost_center",null);
    }else {
        map = rows[0];
    }
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'costCenterBatchUpdatePanel',
        'value': map
    })
    response.appendData(common.arrayList({
        'rawEventName': 'costCenterBatchUpdatePanel.showDialog',
        'rawEventData': 'data'
    }))
}
//批量更新成本中心
actions.costCenterBatchUpdatePanelSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows=aux.rows
    var cost_center=aux.Panel.cost_center
    if (common.isNullOrEmpty(cost_center)){
        throw '成本中心不能为空'
    }
    var settle_cost_list=common.arrayList()
    rows.forEach(function (row){
        settle_cost_list.add(row.id)
    })
    $.queryService.createUpdate("tms_settlement_cost").in("id", settle_cost_list)
        .set("cost_center", cost_center).update()
    response.message='更新成功'
}

//运单关闭
actions.close_shipment = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  var close_reason = aux.close_reason;
  if (_isNullOrEmpty(close_reason)) {
    throw '关闭原因不能为空'
  }

  // 1、国际国内支架运单分离，分别判断是否生成结算单，处理阶段不为承运商的报错
  var orGidList = common.arrayList();
  var blNoList = new java.util.HashSet();
  for (var i = 0; i < rows.length; i++) {
    orGidList.add(rows[i].order_release_gid);
    blNoList.add(rows[i].bl_no);
  }
  var settlementList = $.queryService.select("tms_settlement").in("order_release_gid",orGidList).findAll();
  var bsGidList = common.arrayList();
  if (settlementList.length > 0) {
    var bsXidList = common.arrayList();
    for (var i = 0; i < settlementList.length; i++) {
      bsGidList.add(settlementList[i].shipment_gid);
      if (settlementList[i].user_defined6_icon_gid != 'TRINA.SER_AUDIT') {
        bsXidList.add(settlementList[i].shipment_xid);
      }
    }
    if (bsXidList.length > 0) {
      throw '运单'+ bsXidList +'已发起审批，请联系审批人员驳回至承运商'
    }
  }
  // 2、删除结算单
  if (bsGidList.length > 0) {
    $.queryService.delete("tms_settlement_cost").in("shipment_gid",bsGidList).execute();
    $.queryService.delete("tms_settlement").in("shipment_gid",bsGidList).execute();
  }
  // 3、更新状态，记录关闭处理人、处理时间、关闭原因
  $.queryService.createUpdate("tms_shipment").in("order_release_gid",orGidList)
                  .set("user_defined3_icon_gid","TRINA.BS_CLOSED")
                  .set("bs_close_reason",close_reason)
                  .set("bs_close_user",$.userName)
                  .set("bs_close_time",common.now())
                  .set("is_rate_bs","null")
                  .update();
  $.queryService.createUpdate("tms_order_release").in("order_release_gid",orGidList)
                  .set("is_rate_bs","null")
                  .update();
  // 4、检查按票计费单据
  blNoList.forEach(function (bl_no) {
    // 4.1、检查订单是否存在按票计费订单，有则退出，无则继续
    var check1 = $.queryService.select("tms_order_release").eq("bl_no",bl_no).eq("is_rate_bs","1").findAll();
    if (check1.length <= 0) {
      // 4.2、检查是否存在未生成结算单的订单，无则退出，有则更新
      var check2_sql = "select order_release_gid from tri_tms_order_release s where not exists(select 'Y' from tri_tms_settlement se where se.order_release_gid = s.order_release_gid) and not exists(select 'Y' from tri_tms_shipment bs where bs.order_release_gid = s.order_release_gid and bs.user_defined3_icon_gid = 'TRINA.BS_CLOSED') and s.bl_no = '"+ bl_no +"'";
      var check2 = $.queryService.jdbcTemplate.queryForList(check2_sql);
      if (check2.length > 0) {
        $.queryService.createUpdate("tms_order_release").eq("order_release_gid",check2[0].order_release_gid)
                        .set("is_rate_bs","1")
                        .update();
        $.queryService.createUpdate("tms_shipment").eq("order_release_gid",check2[0].order_release_gid)
                        .set("is_rate_bs","1")
                        .update();
      }
    }
	})

  response.none = 'none'
  response.message = '关闭成功'
}

//关闭运单录入费用
actions.bs_expense_entry = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var aux = request.body.aux;

  // 1、校验
  if (aux.cost_classification=='basic'){
    throw '不能录入基础费用'
  }
  if(isNaN(aux.cost)){
    throw '金额必须为数字';
  }else if (aux.cost == 0) {
    throw '金额不能为0';
  }
  var bsGidList = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    bsGidList.add(rows[i].shipment_gid)
  }
  var check_settlement_list = $.queryService.select("tms_settlement").in("shipment_gid",bsGidList).findAll()
  var settlementBsXidList = common.arrayList();
  for (var i = 0; i < check_settlement_list.length; i++) {
    settlementBsXidList.add(check_settlement_list[i].shipment_xid);
  }
  if (settlementBsXidList.length > 0) {
    throw '运单'+settlementBsXidList+'已生成结算单，请在结算单录入费用'
  }

  // 2、构造结算单
  var settlement_list=common.arrayList();
  rows.forEach(function (item){
    settlement_list.add(item)
  })
  logmsg("===要生成的结算单列表为"+common.toJson(settlement_list))
  if (settlement_list.length){
      $.queryService.batchInsert("tms_settlement", settlement_list);
  }
  // 3、构造费用明细
  var settlement_cost_list=common.arrayList()
  var cost_attribute_basemodel_map = common.get_cost_attribute($)
  logmsg("=====成本中心map为"+common.toJson(cost_attribute_basemodel_map))
  rows.forEach(function (row) {
      var shipment_cost_map=common.hashMap()
      shipment_cost_map.put("shipment_gid",row.shipment_gid)
      shipment_cost_map.put("cost_classification",aux.cost_classification)
      shipment_cost_map.put("rate_item",aux.rate_item)
      shipment_cost_map.put("cost_gid",aux.cost_gid)
      shipment_cost_map.put("cost",aux.cost)
      shipment_cost_map.put("cost_remark",aux.remark)
      shipment_cost_map.put("person_responsible",aux.person_responsible)
      var cost_attribute=cost_attribute_basemodel_map.cost_center_attribute_map.get(row.cost_center)
      //成本中心属性
      logmsg("=====成本中心属性为"+cost_attribute)
      var map=common.get_cost_erp_type(aux.rate_item,cost_attribute,cost_attribute_basemodel_map,aux.cost_gid)
      logmsg("=========会计科目和erp类型的map为"+common.toJson(map))
      shipment_cost_map.put("accounting_subject",map.accounting_subject)
      shipment_cost_map.put("erp_cost_type",map.erp_cost_type)
      if (common.isNullOrEmpty(aux.tax_rate)){
          shipment_cost_map.put("tax_rate",map.tax_rate)  //税率
      }else{
          shipment_cost_map.put("tax_rate",aux.tax_rate)  //税率
      }
      logmsg("====费用明细为"+common.toJson(shipment_cost_map))
      settlement_cost_list.add(shipment_cost_map)

  })
  if (settlement_cost_list.length){
      //批量插入费用明细
      $.queryService.batchInsert("tms_settlement_cost", settlement_cost_list);
  }
  // 4、计算总费用
  var map = common.calculateSettlementTotalCost($,bsGidList);
  for (var key1 in map) {
      logmsg("=========key1=======" + key1);
      var exchange_rate_map = map.get(key1).exchange_rate_map
      var total_amount = map.get(key1).total_amount
      var total_basic_expenses = map.get(key1).total_basic_expenses
      $.queryService.createUpdate("tms_settlement")
          .eq("shipment_gid",key1)
          .set("total_amount",total_amount)
          .set("total_basic_expenses",total_basic_expenses)
          .update();
      $.queryService.createUpdate("tms_shipment")
          .eq("shipment_gid",key1)
          .set("total_amount",total_amount)
          .set("total_basic_expenses",total_basic_expenses)
          .update();
      for (var key2 in exchange_rate_map) {
          logmsg("=========key2=======" + key2);
          $.queryService.createUpdate("tms_settlement_cost")
              .eq("shipment_gid",key1)
              .eq("cost_gid",key2)
              .set("exchange_rate",exchange_rate_map.get(key2))
              .update();
      }
  }
  logmsg("=====aux为"+common.toJson(aux))
  response.message='新增成功'
}
//物流确认更新节点
common.check_update_current_node=function ($,gid_list,node){
    if (gid_list.length){
        var list=$.queryService.select("tms_ship_event").eq("current_node","truck_vehicle_dispatching").in("shipment_gid", gid_list).findAll("id")
        if (list.length){
            $.queryService.createUpdate("tms_shipment").in("shipment_gid", gid_list)
                .set("current_node",node)
                .update()
        }else{
            throw gid_list+'没有派车,不能进行确认'
        }
    }
}
