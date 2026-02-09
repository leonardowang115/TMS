function logmsg(msg) {
    common.getLogger("**********tm_shipment_common.js**********").info(msg);
}
var Collectors = Java.type("java.util.stream.Collectors");
var Document = Java.type("logwire.web.service.document.Document");
var ByteArrayInputStream = Java.type("java.io.ByteArrayInputStream");
var HSSFSheet = Java.type("org.apache.poi.hssf.usermodel.HSSFSheet");
var HSSFRow =Java.type("org.apache.poi.hssf.usermodel.HSSFRow");
var HSSFRichTextString =Java.type("org.apache.poi.hssf.usermodel.HSSFRichTextString");
var HSSFFont =Java.type("org.apache.poi.hssf.usermodel.HSSFFont");
var HSSFDataFormat =Java.type("org.apache.poi.hssf.usermodel.HSSFDataFormat");
var HSSFCellStyle =Java.type("org.apache.poi.hssf.usermodel.HSSFCellStyle");
var HSSFCell =Java.type("org.apache.poi.hssf.usermodel.HSSFCell");
var HSSFWorkbook =Java.type("org.apache.poi.hssf.usermodel.HSSFWorkbook");
var CellRangeAddress =Java.type("org.apache.poi.ss.util.CellRangeAddress");
var RegionUtil = Java.type("org.apache.poi.ss.util.RegionUtil");
var CellRangeAddressList = Java.type("org.apache.poi.ss.util.CellRangeAddressList");
var BorderStyle = Java.type("org.apache.poi.ss.usermodel.BorderStyle");
var HorizontalAlignment=Java.type("org.apache.poi.ss.usermodel.HorizontalAlignment");
var VerticalAlignment= Java.type("org.apache.poi.ss.usermodel.VerticalAlignment");
var FillPatternType=Java.type("org.apache.poi.ss.usermodel.FillPatternType");
var Font=Java.type("org.apache.poi.ss.usermodel.Font");
var IndexedColors=Java.type("org.apache.poi.ss.usermodel.IndexedColors");
//运单--进度更新
actions.tm_shipment_event_update = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    //调用运单更新公共方法
    common.tm_sp_update_progress($,rows,aux,"manual")
    //返回信息
    response.code = "none";
    response.message = "更新成功";
}
//运单更新公共方法
common.tm_sp_update_progress=function($,rows,aux,data_source){

    // 构造更新数据
    var update_map = common.hashMap();
    var sort_map=get_sp_event_sort_all($).get("sort_map")
    sort_map.put(null,-1)
    if (common.isNullOrEmpty(aux.ship_event_code)) {
        //throw '请选择事件类型';
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_sp_update_progress.select_event");
    }else if (aux.ship_event_code == 'truck_vehicle_dispatching') { //派车
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("truck_no",aux.truck_no);  //车牌号
        update_map.put("driver_name",aux.driver_name); //司机
        update_map.put("driver_tel",aux.driver_tel); //司机电话
        update_map.put("local_etd",aux.local_etd); //预计提货时间
        //更新托盘数、数量、总功率
        if(!common.isNullOrEmpty(aux.qty)){
            update_map.put("qty",aux.qty);
        }
        if(!common.isNullOrEmpty(aux.power)){
            update_map.put("power",aux.power);
        }
        if(!common.isNullOrEmpty(aux.warehouse_remark)){
            update_map.put("warehouse_remark",aux.warehouse_remark);
        }
        if(!common.isNullOrEmpty(aux.pallets)){
            update_map.put("pallets",aux.pallets);
        }
        if(!common.isNullOrEmpty(aux.combined_current_grading)){
            update_map.put("combined_current_grading",aux.combined_current_grading);
        }
    }else if (aux.ship_event_code == 'empty_equipment_dispatched') { //已提空箱
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("container_no",aux.container_no);  //箱号
        update_map.put("seal_no",aux.seal_no); //封号
        update_map.put("tare_weight",aux.tare_weight); //皮重
        update_map.put("empty_container_address",aux.empty_container_address); //提空箱地点
        update_map.put("empty_container_finish_time",aux.empty_container_finish_time); //提空箱时间
    }else if (aux.ship_event_code == 'truck_arrive') { //已到厂
        update_map.put("current_node",aux.ship_event_code);
        update_map.put("actual_arrival_factory_time",aux.actual_arrival_factory_time);  //实际到厂时间
    }else if (aux.ship_event_code == 'truck_departure') { //仓库已发货
        update_map.put("current_node",aux.ship_event_code);
        update_map.put("local_atd",aux.local_atd);  //实际发货时间
    }else if (aux.ship_event_code == 'truck_entry') { //进港(到目的地)
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("local_ata",aux.local_ata);  //实际进港时间
    }else if (aux.ship_event_code == 'loaded_on_vessel') { //装船完成
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("actual_shipment_time",aux.actual_shipment_time);  //实际装船完成时间
    }else if (aux.ship_event_code == 'vessel_departure') { //开船
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("m_atd",aux.m_atd);  //实际开船时间
    }else if (aux.ship_event_code == 'vessel_arrival') { //到达目的港
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("m_ata",aux.m_ata);  //实际到港时间
    }else if (aux.ship_event_code == 'customs_clearance') { //清关完成
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("actual_clearance_time",aux.actual_clearance_time);  //清关完成时间
    }else if (aux.ship_event_code == 'out_gate') { //已提重箱
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("destination_pickup_time",aux.destination_pickup_time);  //提重箱时间
    }else if (aux.ship_event_code == 'customer_sign') { //仓库/客户签收
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("customer_sign_time",aux.customer_sign_time);  //签收时间
        //update_map.put("pod_file",aux.pod_file);  //pod文件
    }else if (aux.ship_event_code == 'empty_committed') { //已还箱
        update_map.put("current_node",aux.ship_event_code);  //当前节点
        update_map.put("back_empty_box_time",aux.back_empty_box_time);  //还空箱时间
    }
    // 校验是否填写字段
    tm_ship_event_check_for_layout($,aux,aux.ship_event_code,rows);
    //先对运单根据基础订单号分组
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.order_base_id==null?"":row.order_base_id
    }));

    var interface_list=common.arrayList();
    var deleteTbushipment=common.arrayList()
    var truck_shipment_id_list=common.arrayList()
    map.forEach(function (key,shipment_list) {
        // 记录运单号
        var shipment_id_list = common.arrayList();
        //遍历运单
        for (var i = 0; i < shipment_list.length; i++) {
            var event_update_map = common.hashMap();
            // 1、分别插入事件表(根据节点不同,节点信息不同)
            if(aux.ship_event_code == 'empty_equipment_dispatched'){//已提空箱
                event_update_map.put("truck_no",shipment_list[i].truck_no);
                event_update_map.put("driver_name",shipment_list[i].driver_name);
                event_update_map.put("driver_tel",shipment_list[i].driver_tel);
                event_update_map.put("container_no",aux.container_no);
                event_update_map.put("lead_seal_number",aux.seal_no);
                event_update_map.put("tare_weight",aux.tare_weight);
                event_update_map.put("pickup_empty_box_time",aux.empty_container_finish_time);
                event_update_map.put("pickup_empty_box_place",aux.empty_container_address);
            }else if(aux.ship_event_code == 'truck_vehicle_dispatching'){ //派车
                if(shipment_list[i].execute_bu=='ESBU'){
                    truck_shipment_id_list.add(shipment_list[i].id)
                }
                event_update_map.put("truck_no",aux.truck_no);
                event_update_map.put("driver_name",aux.driver);
                event_update_map.put("driver_tel",aux.driver_tel);
                event_update_map.put("early_pickup_date",aux.local_etd);
            }else if(aux.ship_event_code == 'truck_arrive'){ //已到厂
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("actual_arrival_time",aux.actual_arrival_factory_time);
            }else if(aux.ship_event_code == 'truck_departure'){ //仓库已发货
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("actual_delivery_time",aux.local_atd);
            }else if(aux.ship_event_code == 'truck_entry'){ //进港(起运港)
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("actual_dest_port_time",aux.local_ata);
            }else if(aux.ship_event_code == 'loaded_on_vessel'){ //装船完成
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("actual_shipment_time",aux.actual_shipment_time);
            }else if(aux.ship_event_code == 'vessel_departure'){ //开船
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("atd",aux.m_atd);
            }else if(aux.ship_event_code == 'vessel_arrival'){ //到达目的港
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("ata",aux.m_ata);
            }else if(aux.ship_event_code == 'customs_clearance'){ //清关完成
                event_update_map.put("actual_clearance_time",aux.actual_clearance_time);
            }else if(aux.ship_event_code == 'out_gate'){ //已提重箱
                event_update_map.put("container_no",shipment_list[i].container_no);
                event_update_map.put("destination_pickup_time",aux.destination_pickup_time);
            }else if(aux.ship_event_code == 'customer_signature'){ //仓库/客户签收
                event_update_map.put("customer_sign_time",aux.customer_sign_time);
            }else if(aux.ship_event_code == 'empty_committed'){ //已还箱
                event_update_map.put("back_empty_box_time",aux.back_empty_box_time);
            }else if(aux.ship_event_code == 'report'){ //在途上报
                event_update_map.put("report_explain",aux.report_explain);
                event_update_map.put("report_location",aux.report_location);
                event_update_map.put("report_time",aux.report_time);
            }
            //补充公共节点信息
            event_update_map.put("order_base_id",shipment_list[i].order_base_id);
            event_update_map.put("current_code",aux.ship_event_code);
            event_update_map.put("event_time",common.now());
            event_update_map.put("data_source",data_source);
            event_update_map.put("business_type",shipment_list[i].business_type);
            event_update_map.put("identify",$.userName);
            event_update_map.put("shipment_id",shipment_list[i].id);
            event_update_map.put("shipment_no",shipment_list[i].shipment_no);
            $.queryService.insert("tm_shipment_event",event_update_map);
            //记录要更新的运单号
            if(aux.ship_event_code != 'report'){
                shipment_id_list.add(shipment_list[i].id);
                if(aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched' || aux.ship_event_code == 'truck_entry' || aux.ship_event_code=='customs_clearance' || aux.ship_event_code=='out_gate' || aux.ship_event_code=='empty_committed'){
                    //更新节点为派车或者已提空箱时候其他段运单信息也进行同步
                    if(shipment_list[i].order_type && shipment_list[i].order_type.indexOf("国际")>=0){
                        common.sync_other_all_lane_shipment_info($,shipment_list[i].shipment_no,update_map,aux.ship_event_code)
                    }


                }
            }
            //更新节点为派车或者已提空箱,记录更新日志
            if(aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched'){
                var insert_log_map=common.hashMap(
                    "shipment_id",shipment_list[i].id,
                    "shipment_no",shipment_list[i].shipment_no,
                    "truck_no",aux.truck_no,
                    "driver_name",aux.driver_name,
                    "driver_tel",aux.driver_tel,
                    "container_no",aux.container_no,
                    "seal_no",aux.seal_no,
                    "tare_weight",aux.tare_weight,
                    "empty_container_finish_time",aux.empty_container_finish_time,
                    "empty_container_address",aux.empty_container_address
                )
                $.queryService.insert("md_dispatch_change_log",insert_log_map);
            }
        }

        logmsg("=====运单id列表为"+shipment_id_list)
        if (shipment_id_list.length>0){
            //要更新节点的运单列表
            var total_list=$.queryService.select("tm_shipment_query").in("id",shipment_id_list).findAll("id","is_outgoing")
            //可以更新车牌号、集装箱号、铅封号的运单号列表
            var shipment_id_list_all=common.arrayList()
            //因为wms出库结果为是的所以不可以更新车牌号、集装箱号、铅封号的运单号列表(但可以正常更新除这三个字段之外的信息)
            var shipment_id_list_part=common.arrayList()
            total_list.forEach(function (total) {
                if (total.is_outgoing=="1"){
                    shipment_id_list_part.add(total.id)
                }else{
                    shipment_id_list_all.add(total.id)
                }
            })
            //批量更新运单
            if (shipment_id_list_all.length){
                var update = $.queryService.createUpdate("tm_shipment").in("id",shipment_id_list_all)
                for (var k in update_map) {
                    if (k=="truck_no"){
                        //更新车牌号时,同时更新对应订单的车牌号
                        common.update_or_truck_no($,shipment_id_list_all,update_map[k])
                    }
                    if(k=='m_atd' || k=='m_ata'){
                        //更新对应的欧洲订单
                        common.update_in_or_param($,shipment_id_list_all,k,update_map[k])
                    }
                    update.set(k,update_map.get(k))
                }
                update.update();
            }
            if(shipment_id_list_part.length){
                var update_part=$.queryService.createUpdate("tm_shipment_query").in("id",shipment_id_list_part)
                for (var k in update_map) {
                    if (!(k =='truck_no' || k =='container_no' || k =='seal_no')){
                        update_part.set(k,update_map.get(k))
                    }
                    if(k=='m_atd' || k=='m_ata'){
                        //更新对应的欧洲订单
                        common.update_in_or_param($,shipment_id_list_part,k,update_map[k])
                    }
                }
                update_part.update();
            }
            logmsg("=====运单id列表为"+shipment_id_list)
            var shipment_list=$.queryService.select("tm_shipment").in("id",shipment_id_list).findAll()
            shipment_list.forEach(function (item) {
               if(item.execute_bu=="CMBU") {
                  if(item.shipment_type=="1" || item.shipment_type=="3" || item.shipment_type=="5" || item.shipment_type=="6" || item.shipment_type=="7"){
                        //如果为派车或者已提空箱节点并且为运单类型为1或3,自动触发装车计划接口
                        if((aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched' ) && (item.push_wms_flag=='1')){
                            interface_list.add(item)
                        }
                  }
               }else if(item.execute_bu=="TBU"){
                    if(aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched' ){
                        if(item.order_type=='国内支架' && item.data_source!='input'){
                            deleteTbushipment.add(item)

                        }else if(item.order_type=='国际支架' && item.shipment_type=='2' && item.data_source!='input'){//国际拖车段才会传输wms
                            deleteTbushipment.add(item)
                        }
                    }
               }

            })
            //判断是否要更新基础订单,如果基础订单为空直接跳过
            if(!common.isNullOrEmpty(key)){
                //根据节点查找其他的运单来判断是否要更新基础订单
                var list=null
                if (aux.ship_event_code == 'truck_entry'){//进港节点
                    list=$.queryService.select("tm_shipment").eq("order_base_id",key).notIn("id",shipment_id_list).ne("shipment_type","4").findAll("current_node")
                }else if(aux.ship_event_code == 'truck_vehicle_dispatching' || aux.ship_event_code == 'empty_equipment_dispatched' || aux.ship_event_code =='truck_arrive' ||
                    aux.ship_event_code == 'truck_departure'){ //公路节点
                    list=$.queryService.select("tm_shipment").eq("order_base_id",key).notIn("id",shipment_id_list).in("shipment_type","1,2").findAll("current_node")
                }else if(aux.ship_event_code =='loaded_on_vessel' || aux.ship_event_code == 'vessel_departure' || aux.ship_event_code =='vessel_arrival' || aux.ship_event_code == 'empty_committed'
                    || aux.ship_event_code == 'out_gate'|| aux.ship_event_code == 'customs_clearance'){ //海运节点
                    list=$.queryService.select("tm_shipment").eq("order_base_id",key).notIn("id",shipment_id_list).in("shipment_type","3,1").findAll("current_node")
                }else if(aux.ship_event_code == 'customer_signature'){//仓库客户签收节点只有国内运单
                    list=$.queryService.select("tm_shipment").eq("order_base_id",key).notIn("id",shipment_id_list).eq("shipment_type","1").findAll("current_node")
                }
                /*if (aux.ship_event_code == 'empty_equipment_dispatched'){//已提空箱
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"estimated_empty_pickup_time",aux.estimated_pickup_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'truck_arrive'){//已到厂
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"actual_pack_time",aux.actual_arrival_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'truck_departure'){//仓库已发货
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"attribute_date3",aux.actual_delivery_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'truck_entry'){//进港(起运港)
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"actual_arrival_time",aux.actual_dest_port_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'loaded_on_vessel'){//装船完成
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"actual_shipment_time",aux.actual_shipment_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'vessel_departure'){//开船
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"actual_sail_time",aux.actual_sail_time,event_update_map,sort_map,data_source)
                }else if(aux.ship_event_code == 'vessel_arrival'){//到达目的港
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"actual_arrive_port_time",aux.actual_arrive_port_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'out_gate'){//已提重箱
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"estimated_pickup_time",aux.destination_pickup_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'empty_committed'){//已还箱
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"estimated_return_box_time",aux.back_empty_box_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'truck_vehicle_dispatching'){//派车
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"plan_arrival_time",aux.plan_arrival_time,event_update_map,sort_map)
                }else if(aux.ship_event_code == 'customs_clearance'){//清关完成
                    common.check_whether_update_order_base($,list,key,aux.ship_event_code,"actual_clearance_time",aux.actual_clearance_time,event_update_map,sort_map)
                }*/
                common.tm_check_whether_update_order_base($,list,key,aux,sort_map,'manual')

            }
        }
    })
    if (interface_list.length){
        //执行装车计划接口和公路订阅接口
        logmsg("=============派车组件需要调用装车计划和公路订阅接口的参数为:"+common.toJson(interface_list))
        try {
            common.tm_resolve_loading_plan_result($, interface_list)
        } catch (e) {
            logmsg("============进度更新装车计划报错为"+e)
        }

    }
    //运单更新,支架调用wms
    if(deleteTbushipment.size()>0){
        try {
            logmsg("====支架更新调度装车计划接口参数为"+common.toJson(deleteTbushipment))
            common.loading_plan_to_wms ($,  deleteTbushipment, "U");
        } catch (e) {
            logmsg("====支架更新调度装车计划接口报错为"+e)
        }
    }
    //储能给仓库发邮件
    if(truck_shipment_id_list.size()>0){
        logmsg("====储能进来的列表为"+common.toJson(truck_shipment_id_list))
        //查询运单信息
        var truck_shipment_list=$.queryService.select("tm_shipment_query").in("id",truck_shipment_id_list).findAll()
        var truck_map = truck_shipment_list.stream().collect(Collectors.groupingBy(function (row) {
            return row.source_location_id==null?"":row.source_location_id
        }));
        truck_map.forEach(function (key,list){
            //按照起始地分组发送邮箱
            common.sp_send_email_to_source_location($,list,"新增")
        })
    }
}

//获取所有节点的顺序
function get_sp_event_sort_all($) {
    var result_map=common.hashMap()
    var sort_map=common.hashMap()
    var label_map=common.hashMap()
    var list=$.queryService.select("choice").eq("category","ship_event_code").findAll("value","seq","label")
    list.forEach(function (item) {
        sort_map.put(item.value,item.seq)
        label_map.put(item.value,item.label)
    })
    result_map.put("sort_map",sort_map)
    result_map.put("label_map",label_map)
    return result_map
}

/*基础订单-运单-节点更新-页面参数校验*/
function tm_ship_event_check_for_layout($,aux,code,rows) {
    if(code=='truck_vehicle_dispatching'){ //派车
        if (common.isNullOrEmpty(aux.truck_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.truck_no_not_empty");
        }
        if (common.isNullOrEmpty(aux.driver_name)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.driver_no_not_empty");
        }
        if (common.isNullOrEmpty(aux.driver_tel)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.driver_tel_not_empty");
        }
        if (common.isNullOrEmpty(aux.local_etd)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.early_pick_up_date_not_empty");
        }
        rows.forEach(function (row) {
            if (!common.isNullOrEmpty(row.current_node)){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.current_node_not_empty",[row.shipment_no],'默认内容');

            }
        })
      //新增车辆和司机信息
     common.creat_driver_vehicle($, aux, rows)

    }else if(code=='empty_equipment_dispatched'){ //已提空箱
        //已提空箱校验
        if (common.isNullOrEmpty(aux.container_no)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.container_no_not_empty");
        }
        if (rows.length>1&&(!scpStrIsNullOrEmpty(aux.container_no)||!scpStrIsNullOrEmpty(aux.seal_no))){
            //throw '箱号、封号不能批量录入!'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.container_no_seal_not_together");
        }
        rows.forEach(function (row) {
            if(row.order_type.indexOf("国内")>=0){
                //国内没有已提空箱节点
                //throw '运单号为'+row.shipment_xid+'的为国内运单,不能更新为已提空箱节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.inland_ship_not_update__equipment_dispatched",[row.shipment_no],'默认内容');
            }else{
                if (row.current_node!='truck_vehicle_dispatching'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为派车,不能更新为已提空箱节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_truck_not_empty_equipment",[row.shipment_no],'默认内容');

                }
            }
        })
    }else if(code=='truck_arrive'){ //已到厂
        if (common.isNullOrEmpty(aux.actual_arrival_factory_time)){
            //throw '实际到厂时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_arrival_time_not_empty");
        }
        rows.forEach(function (row) {
            if(row.order_type.indexOf("国内")>=0){
                //国内没有已提空箱节点
                if (row.current_node!='truck_vehicle_dispatching'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为派车,不能更新为已到厂节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_truck_not_truck_arrive",[row.shipment_no],'默认内容');
                }
            }else{
                if (row.current_node!='empty_equipment_dispatched' && row.shipment_type!="1"){
                    //throw '运单号为'+row.shipment_xid+'的节点不为已提空箱,不能更新为已到厂节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.not_empty_equipment_not_truck_arrive",[row.shipment_no],'默认内容');
                }
            }
        })
    }else if(code=='truck_departure'){ //仓库已发货
        if (common.isNullOrEmpty(aux.local_atd)){
            //throw '实际发货时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_delivery_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='truck_arrive'){
                //throw '运单号为'+row.shipment_xid+'的节点不为已到厂,不能更新为仓库已发货节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_arrive_not_truck_departure",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='truck_entry'){ //进港(到目的地)
        if (common.isNullOrEmpty(aux.local_ata)){
            //throw '实际进港时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_dest_port_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.shipment_type=='3' || row.shipment_type=='5' || row.shipment_type=='6'){
                if(!common.isNullOrEmpty(row.current_node)){
                    //throw '运单号为'+row.shipment_xid+'的节点不为空,不能更新为进港(到目的地)节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.node_not_empty_not_truck_entry",[row.shipment_no],'默认内容');
                }
            }else {
                if (row.current_node!='truck_departure'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为仓库已发货,不能更新为进港(到目的地)节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_departure_not_truck_entry",[row.shipment_no],'默认内容');

                }
            }
        })
    }else if(code=='loaded_on_vessel'){ //装船完成
        if (common.isNullOrEmpty(aux.actual_shipment_time)){
            //throw '实际装船完成时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_shipment_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='truck_entry'){
                //throw '运单号为'+row.shipment_xid+'的节点不为进港(到目的地),不能更新为装船完成节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_entry_not_loaded_on_vessel",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='vessel_departure'){ //开船
        if (common.isNullOrEmpty(aux.m_atd)){
            //throw '实际开船时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_sail_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='loaded_on_vessel'){
                //throw '运单号为'+row.shipment_xid+'的节点不为装船完成,不能更新为开船节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_loaded_on_vessel_to_vessel_departure",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='vessel_arrival'){ //到达目的港
        if (common.isNullOrEmpty(aux.m_ata)){
            //throw '实际到港时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_arrive_port_time_not_empty");
        }
        rows.forEach(function (row) {
            if(row.shipment_type=='4'){
              //var atds=  $.queryService.select("tm_shipment").eq("order_release_id",row.order_release_id).isNotNull("m_atd").count()
              var sql = " select id from tri_tm_shipment where  order_release_id= '"+row.order_release_id+"' and  m_atd is not null"
              var atds = $.jdbcTemplate.queryForList(sql);
              if(atds.size()<=0){
                 throw '运单号为'+row.shipment_no+'的提单还没开船,不能更新到达目的港节点'
              }
            }else{
                if (row.current_node!='vessel_departure'){
                    //throw '运单号为'+row.shipment_xid+'的节点不为开船,不能更新为到达目的港节点'
                    throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_vessel_departure_to_vessel_arrival",[row.shipment_no],'默认内容');
                }
            }

        })
    }else if(code=='out_gate'){ //已提重箱
        if (common.isNullOrEmpty(aux.destination_pickup_time)){
            //throw '提重箱时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.destination_pickup_time_not_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='customs_clearance'){
                //throw '运单号为'+row.shipment_xid+'的节点不为清关完成,不能更新为已提重箱节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_customs_clearance_to_out_gate",[row.shipment_no],'默认内容');

            }
        })
    }else if(code=='customs_clearance'){ //清关完成
        if (common.isNullOrEmpty(aux.actual_clearance_time)){
            //throw '清关完成时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.actual_clearance_time_empty");

        }
        rows.forEach(function (row) {
            if (row.current_node!='vessel_arrival'){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_vessel_arrival_to_customs_clearance",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='customer_sign'){ //仓库/客户签收
        if (common.isNullOrEmpty(aux.customer_sign_time)){
            //throw '签收时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.customer_sign_time_empty");
        }
        rows.forEach(function (row) {
            if (row.current_node!='truck_entry'){
                //throw '运单号为'+row.shipment_xid+'的节点不为进港(到目的地),不能更新为仓库/客户签收节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_truck_departure_to_customer_signature",[row.shipment_no],'默认内容');
            }
        })
    }else if(code=='empty_committed'){ //已还箱
        if (common.isNullOrEmpty(aux.back_empty_box_time)){
            //throw '实际还箱时间为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.back_empty_box_time_not_empty");

        }
        rows.forEach(function (row) {
            if (row.current_node!='out_gate'){
                //throw '运单号为'+row.shipment_xid+'的节点不为已提重箱,不能更新为已还箱节点'
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.no_out_gate_to_empty_committed",[row.shipment_no],'默认内容');

            }
        })
    }else if(code=='report'){ //在途上报
        if (common.isNullOrEmpty(aux.report_location)){
            //throw '上报地点不能为空'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.report_location_not_empty");
        }
        if (common.isNullOrEmpty(aux.report_time)){
            throw '上报时间不能为空'
        }
    }
}

//更新对应订单的车牌号公共方法
common.update_or_truck_no = function ($,shipment_id_list,truck_no) {
    var or_list=$.queryService.select("tm_shipment").in("id",shipment_id_list).findAll("order_release_id")
    if (or_list.length){
        var or_id_list=common.arrayList()
        or_list.forEach(function (or) {
            if(or.order_release_id){
                or_id_list.add(or.order_release_id)
            }
        })
        if (or_id_list.length){
            $.queryService.createUpdate("tm_order_release").in("id", or_id_list)
                .set("truck_no", truck_no).update()
        }
    }
}

/*根据运单信息判断是否要更新基础订单节点信息
* shipment_current_node_list:其他同类型运单的节点
* order_base_id:基础订单ID
* aux:节点填写的数据
* sort_map:运单节点顺序map
* data_source:数据来源
* */
common.tm_check_whether_update_order_base=function($,shipment_current_node_list,order_base_id,aux,sort_map,data_source){

    var order_base_item=common.hashMap()
    logmsg("======list为"+common.toJson(shipment_current_node_list))

    /*var order_base_list=$.getQueryService().select("tm_order_base").eq("id",order_base_id).findAll("current_node","actual_sail_time","id","execute_bu")
    */
    var sql="select current_node,actual_sail_time,id,execute_bu from tri_tm_order_base where id= '"+order_base_id+"'";
    var order_base_list=$.getQueryService().getJdbcTemplate().queryForList(sql)
    logmsg("======查到的基础订单为"+common.toJson(order_base_list))
    //更新节点对应基础订单要更新的字段map
    var update_sp_ob_map=common.hashMap()
    update_sp_ob_map.put("truck_vehicle_dispatching","plan_arrival_time") //派车-预计到场时间
    update_sp_ob_map.put("empty_equipment_dispatched","actual_empty_pickup_time")  //已提空箱-实际提空箱时间
    update_sp_ob_map.put("truck_arrive","actual_pack_time") //已到厂-实际装箱时间
    update_sp_ob_map.put("truck_departure","actual_delivery_time") //仓库已发货-实际发货时间
    update_sp_ob_map.put("truck_entry","actual_arrival_time") //进港(到目的地)-实际进港时间
    update_sp_ob_map.put("loaded_on_vessel","actual_shipment_time") //装船完成-实际装船时间
    update_sp_ob_map.put("vessel_departure","actual_sail_time") //开船-实际开船时间
    update_sp_ob_map.put("vessel_arrival","actual_arrive_port_time") //到达目的港-实际到港时间
    update_sp_ob_map.put("out_gate","actual_pickup_time") //已提重箱-实际提重箱时间
    update_sp_ob_map.put("empty_committed","actual_return_box_time") //已还箱-实际还箱日期
    update_sp_ob_map.put("customs_clearance","actual_clearance_time") //清关完成-实际清关日期
    //更新节点对应基础订单要用到aux字段的值
    var update_sp_value_map=common.hashMap()
    update_sp_value_map.put("truck_vehicle_dispatching","local_etd") //派车-预计提货时间
    update_sp_value_map.put("empty_equipment_dispatched","empty_container_finish_time")  //已提空箱-实际提空箱时间
    update_sp_value_map.put("truck_arrive","actual_arrival_factory_time") //已到厂-实际装箱时间
    update_sp_value_map.put("truck_departure","local_atd") //仓库已发货-实际发货时间
    update_sp_value_map.put("truck_entry","local_ata") //进港(到目的地)-实际进港时间
    update_sp_value_map.put("loaded_on_vessel","actual_shipment_time") //装船完成-实际装船时间
    update_sp_value_map.put("vessel_departure","m_atd") //开船-实际开船时间
    update_sp_value_map.put("vessel_arrival","m_ata") //到达目的港-实际到港时间
    update_sp_value_map.put("out_gate","destination_pickup_time") //已提重箱-实际提重箱时间
    update_sp_value_map.put("empty_committed","back_empty_box_time") //已还箱-实际还箱日期
    update_sp_value_map.put("customs_clearance","actual_clearance_time") //清关完成-实际清关日期
    order_base_item.put("current_node",order_base_list[0].current_node)
    if(shipment_current_node_list.length<=0){
        //判断当前基础订单节点是否在需要更新的基础订单节点之前,是的话才更新
        logmsg("========原节点顺序为"+sort_map.get(order_base_item.current_node))
        logmsg("========要更新的节点顺序为"+sort_map.get(aux.ship_event_code))
        logmsg("========更新结果为"+sort_map.get(order_base_item.current_node) < sort_map.get(aux.ship_event_code))
        if (sort_map.get(order_base_item.current_node) < sort_map.get(aux.ship_event_code) || sort_map.get(order_base_item.current_node)==null){
            logmsg("========要更新的基础订单id为"+order_base_id)
            //获取更新开船前的实际开船时间
            var before_actual_sail_time=order_base_list[0].actual_sail_time

            $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("current_node",aux.ship_event_code).set(update_sp_ob_map.get(aux.ship_event_code),aux[update_sp_value_map[aux.ship_event_code]]).update()
            //插入基础订单节点明细
            common.insertObEvent($,order_base_list[0],aux,data_source)
            // 发送发货通知反馈接口
            if(order_base_list[0].execute_bu=='CMBU'){
                var task = $.newTaskContext('shipping_advice_transport_feedback_task')
                var args=[]
                args[0]=null
                args[1]=order_base_id
                args[2]=aux.ship_event_code
                args[3]=null
                args[4]=aux[update_sp_value_map[aux.ship_event_code]]
                $.task(task, args)
            }
            //开船节点需要同步到cms
            if(aux.ship_event_code=='vessel_departure'){
                logmsg("要更新基础订单的开船节点了")
                var ob_list= $.queryService.select("tm_order_base_query").eq("id",order_base_id).findAll()
                if(order_base_list[0].execute_bu=='CMBU'){
                    common.bulidBlInformationSync($,ob_list)
                }
                var change_message=""
                logmsg("=========更新前的实际开船时间"+before_actual_sail_time)
                logmsg("=========更新后的实际开船时间"+ob_list[0].actual_sail_time)
                if (common.isNullOrEmpty(before_actual_sail_time) || before_actual_sail_time.toString().substring(0,10)!=common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd").toString()){
                    //原先实际开船时间为空或者要更新的实际开船时间和之前的不同
                    change_message="实际开船时间由"+(common.isNullOrEmpty(before_actual_sail_time)?"空":before_actual_sail_time.toString().substring(0,10))+"更新为"+common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd")
                }
                logmsg("====更改信息为"+change_message)
                var shipping_date_log_map=common.hashMap()
                shipping_date_log_map.put("order_base_id",order_base_id)
                if (data_source=='follow_interface'){
                    shipping_date_log_map.put("data_source","elane")
                }else{
                    shipping_date_log_map.put("data_source","progress")
                }
                shipping_date_log_map.put("bl_no",ob_list[0].bl_no)
                shipping_date_log_map.put("booking_no",ob_list[0].booking_no)
                shipping_date_log_map.put("hbl",ob_list[0].hbl)
                shipping_date_log_map.put("ams_no",ob_list[0].ams_no)
                shipping_date_log_map.put("entry_ship_no",ob_list[0].entry_ship_no)
                shipping_date_log_map.put("is_atd_update","1")
                shipping_date_log_map.put("atd",ob_list[0].actual_sail_time)
                shipping_date_log_map.put("etd",ob_list[0].etd)
                shipping_date_log_map.put("eta",ob_list[0].eta)
                shipping_date_log_map.put("epo",ob_list[0].epo)
                shipping_date_log_map.put("epc",ob_list[0].epc)
                shipping_date_log_map.put("f_etd",ob_list[0].f_etd)
                shipping_date_log_map.put("f_eta",ob_list[0].f_eta)
                shipping_date_log_map.put("f_atd",ob_list[0].f_atd)
                shipping_date_log_map.put("early_pickup_date",ob_list[0].early_pickup_date)
                shipping_date_log_map.put("f_vsl_voy",ob_list[0].f_vsl_voy)
                shipping_date_log_map.put("m_vsl_voy",ob_list[0].m_vsl_voy)
                shipping_date_log_map.put("change_message",change_message)
                $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)

            }
            //到达目的港节点需要同步到CMS
            if(aux.ship_event_code=='vessel_arrival' && order_base_list[0].execute_bu=='CMBU'){
                logmsg("要更新基础订单的到达目的港节点了")
                var ob_list= $.queryService.select("tm_order_base_query").eq("id",order_base_id).findAll()
                common.bulidBlInformationSync($,ob_list)
            }
        }

        if (update_sp_ob_map.get(aux.ship_event_code)=='actual_arrive_port_time' && !common.isNullOrEmpty(aux[update_sp_value_map[aux.ship_event_code]]) && $.queryService.select("tm_bl_event").eq("order_base_id",order_base_id).eq("bl_event_code","vessel_arrival").findAll().length<=0){
            $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("actual_arrive_port_time",aux[update_sp_value_map[aux.ship_event_code]]).update()
            /*event_update_map.put("order_base_gid",order_base_id)
            $.queryService.insert("bl_event",event_update_map);*/
        }

    }else{
        logmsg("========else原节点顺序为"+sort_map.get(order_base_item.current_node))
        var count=0
        logmsg("========count的值为"+count)
        logmsg("========list长度为"+shipment_current_node_list.length)
        for (var k = 0; k < shipment_current_node_list.length; k++) {
            logmsg("========sortmap的值为"+sort_map)
            if (sort_map.get(shipment_current_node_list[k].current_node) >= sort_map.get(aux.ship_event_code)){
                logmsg("========list[k]的节点顺序为"+sort_map.get(shipment_current_node_list[k].current_node))
                logmsg("========要更新的节点顺序为"+sort_map.get(aux.ship_event_code))
                count++
            }
        }
        logmsg("========count的值最终为"+count)
        //运单的节点都在要更新的节点之后并且当前运单的节点在要更新的节点之前,则更新基础订单节点状态
        logmsg("========原节点顺序为"+sort_map.get(order_base_item.current_node))
        logmsg("========要更新的节点顺序为"+sort_map.get(aux.ship_event_code))
        logmsg("========判断是否相等"+(count==shipment_current_node_list.length))
        logmsg("========大小比较结果"+(parseInt(sort_map.get(order_base_item.current_node) < parseInt(sort_map.get(aux.ship_event_code)))))
        if (count==shipment_current_node_list.length && ((sort_map.get(order_base_item.current_node) < sort_map.get(aux.ship_event_code)) || sort_map.get(order_base_item.current_node)==null)){
            logmsg("========要更新的基础订单id为"+order_base_id)
            //获取更新开船前的实际开船时间
            var before_actual_sail_time=order_base_list[0].actual_sail_time
            logmsg("========要更新的基础订单的字段为"+(update_sp_ob_map.get(aux.ship_event_code)))
            logmsg("========aux为"+common.toJson(aux))
            logmsg("========要更新的基础订单的字段值为"+(aux[update_sp_value_map[aux.ship_event_code]]))

            $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("current_node",aux.ship_event_code).set(update_sp_ob_map.get(aux.ship_event_code),aux[update_sp_value_map[aux.ship_event_code]]).update()
            //插入基础订单明细
            common.insertObEvent($,order_base_list[0],aux,data_source)
            // 发送发货通知反馈接口
            if(order_base_list[0].execute_bu=='CMBU'){
                var task = $.newTaskContext('shipping_advice_transport_feedback_task')
                var args=[]
                args[0]=null
                args[1]=order_base_id
                args[2]=aux.ship_event_code
                args[3]=null
                args[4]=aux[update_sp_value_map[aux.ship_event_code]]
                $.task(task, args)
            }
            //开船节点需要同步到cms
            if(aux.ship_event_code=='vessel_departure'){
                logmsg("要更新基础订单的开船节点了")
                var ob_list= $.queryService.select("tm_order_base_query").eq("id",order_base_id).findAll()
                if(order_base_list[0].execute_bu=='CMBU'){
                    common.bulidBlInformationSync($,ob_list)
                }
                var change_message=""
                logmsg("=========更新前的实际开船时间"+before_actual_sail_time)
                logmsg("=========更新后的实际开船时间"+ob_list[0].actual_sail_time)
                if (common.isNullOrEmpty(before_actual_sail_time) || before_actual_sail_time.toString().substring(0,10)!=common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd").toString()){
                    //原先实际开船时间为空或者要更新的实际开船时间和之前的不同
                    change_message="实际开船时间由"+(common.isNullOrEmpty(before_actual_sail_time)?"空":before_actual_sail_time.toString().substring(0,10))+"更新为"+common.formatDateTime(ob_list[0].actual_sail_time, "yyyy-MM-dd")
                }
                logmsg("====更改信息为"+change_message)
                var shipping_date_log_map=common.hashMap()
                shipping_date_log_map.put("order_base_id",order_base_id)
                if (data_source=='follow_interface'){
                    shipping_date_log_map.put("data_source","elane")
                }else{
                    shipping_date_log_map.put("data_source","progress")
                }
                shipping_date_log_map.put("bl_no",ob_list[0].bl_no)
                shipping_date_log_map.put("booking_no",ob_list[0].booking_no)
                shipping_date_log_map.put("hbl",ob_list[0].hbl)
                shipping_date_log_map.put("ams_no",ob_list[0].ams_no)
                shipping_date_log_map.put("entry_ship_no",ob_list[0].entry_ship_no)
                shipping_date_log_map.put("is_atd_update","1")
                shipping_date_log_map.put("atd",ob_list[0].actual_sail_time)
                shipping_date_log_map.put("etd",ob_list[0].etd)
                shipping_date_log_map.put("eta",ob_list[0].eta)
                shipping_date_log_map.put("epo",ob_list[0].epo)
                shipping_date_log_map.put("epc",ob_list[0].epc)
                shipping_date_log_map.put("f_etd",ob_list[0].f_etd)
                shipping_date_log_map.put("f_eta",ob_list[0].f_eta)
                shipping_date_log_map.put("f_atd",ob_list[0].f_atd)
                shipping_date_log_map.put("early_pickup_date",ob_list[0].early_pickup_date)
                shipping_date_log_map.put("f_vsl_voy",ob_list[0].f_vsl_voy)
                shipping_date_log_map.put("m_vsl_voy",ob_list[0].m_vsl_voy)
                shipping_date_log_map.put("change_message",change_message)
                $.queryService.insert("tm_shipping_date_log",shipping_date_log_map)

            }
            //到达目的港节点需要同步到CMS
            if(aux.ship_event_code=='vessel_arrival'  && order_base_list[0].execute_bu=='CMBU'){
                logmsg("要更新基础订单的到达目的港节点了")
                var ob_list= $.queryService.select("tm_order_base_query").eq("id",order_base_id).findAll()
                common.bulidBlInformationSync($,ob_list)
            }
        }
        if (count==shipment_current_node_list.length && update_sp_ob_map.get(aux.ship_event_code)=='actual_arrive_port_time' && !common.isNullOrEmpty(aux[update_sp_value_map[aux.ship_event_code]]) && $.queryService.select("tm_bl_event").eq("order_base_id",order_base_id).eq("bl_event_code","vessel_arrival").findAll().length<=0){
            $.queryService.createUpdate("tm_order_base").eq("id",order_base_id).set("actual_arrive_port_time",aux[update_sp_value_map[aux.ship_event_code]]).update()
            /*event_update_map.put("order_base_gid",order_base_id)
            $.queryService.insert("bl_event",event_update_map);*/
        }
    }
}

//运单-陆运调度信息导入方法
actions.tm_dispatching_information_import = function($,namespace, request, response) {
    var rows = request.body.selectedRows
    var msg = common.arrayList()
    var wrong_delivery = common.arrayList();
    logmsg("=======rows=======" + rows);
    var interface_list = common.arrayList();

    if (common.isNullOrEmpty(rows)) {
        //throw '系统未读取到数据，请将导入的文件和系统提供的模板保持一致，删除无用的行或列';
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.no_data");
    }
    for (var i = 0; i < rows.length; i++) {
        var header = rows[i].header;
        var shipment_no = header.shipment_no; //运单号
        var driver_name = header.driver_name; //司机
        var driver_tel = header.driver_tel; //联系方式
        var truck_no = header.truck_no; //车牌
        var local_etd = header.local_etd; //预计提货时间
        var container_no = header.container_no; //集装箱号
        var pallets = header.pallets; //托数
        var seal_no = header.seal_no; //铅封号
        var tare_weight = header.tare_weight; //皮重
        var empty_container_finish_time = header.empty_container_finish_time; //实际提箱时间
        var empty_container_address = header.empty_container_address; //实际提箱地点
        interface_list.add(header);


        // 1、校验
        // 1.1、运单号
        var is_inland = true; //是否国内
        var check_ship_list = common.arrayList();
        if (shipment_no == null || shipment_no == "" || shipment_no == undefined) {
            //msg.add("第" + (header._row_num+1) + "行的运单号不允许为空！");
            msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.shipment_no_not_empty", [header._row_num+1], "默认内容"));
            wrong_delivery.add(shipment_no);
            continue;
        }else {
            check_ship_list = $.queryService.select("tm_shipment_query").eq("shipment_no",shipment_no).findAll();
            if (check_ship_list.size() <= 0) {
                //msg.add("第" + (header._row_num+1) + "行的运单号["+ shipment_no +"]失效！");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.invalid_shipment_no", [header._row_num+1,shipment_no], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
            }

        }
        // 车牌集装箱不能同时为空
        if (common.isNullOrEmpty(truck_no) && common.isNullOrEmpty(container_no)) {
            //msg.add("第" + (header._row_num+1) + "车牌号和集装箱号不能同时为空");
            msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.truck_container_no_both_empty", [header._row_num+1], "默认内容"));
            wrong_delivery.add(shipment_no);
            continue;
        }
        if (common.isNullOrEmpty(local_etd)) {
            //msg.add("第" + (header._row_num+1) + "预计提货时间不能为空");
            msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.local_etd_not_empty", [header._row_num+1], "默认内容"));
            wrong_delivery.add(shipment_no);
            continue;
        }

        // 1.2、司机
        if (common.isNullOrEmpty(driver_name)) {
                //msg.add("第" + (header._row_num+1) + "行的[司机姓名/驾驶证号]存在空字符，请检查内容！");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.driver_name_empty", [header._row_num+1], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
        }
        // 1.3、联系方式
        if (!common.isNullOrEmpty(driver_tel)) {
            if (/\s/.test(driver_tel.toString())) {
                //msg.add("第" + (header._row_num+1) + "行的[手机号]存在空字符，请检查内容！");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.driver_tel_empty", [header._row_num+1], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
            }
        }
        // 1.4、车牌
        if (!common.isNullOrEmpty(truck_no)) {
            if (/\s/.test(truck_no.toString())) {
                //msg.add("第" + (header._row_num+1) + "行的[车牌号]存在空字符，请检查内容！");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.truck_no_empty", [header._row_num+1], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
            }
            /*if (!common.checkTruckNo(truck_no)) {
                msg.add("第" + (header._row_num+1) + "行的车牌不合规！");
                wrong_delivery.add(shipment_no);
                continue;
            }*/
        }

        // 23-04-17 gaoyang 陆运调度导入更改为-派车、提空箱节点导入逻辑
        // 2、判断更新节点
        if (!common.isNullOrEmpty(truck_no) && _isNullOrEmpty(container_no)) {
            // 有车牌无集装箱-派车
            if (check_ship_list[0].shipment_type == '3') {
                //msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_no +"]'为海运运单,不能更新公路节点");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.sea_shipment_no_road_node", [header._row_num+1,shipment_no], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
            }else {
                var aux = common.hashMap();
                aux.put("ship_event_code","truck_vehicle_dispatching");
                aux.put("current_node",check_ship_list[0].current_node);
                aux.put("truck_no",truck_no);  //车牌号
                aux.put("driver_name",driver_name); //司机
                aux.put("driver_tel",driver_tel); //司机电话
                aux.put("local_etd",local_etd); //预计提货时间
                common.tm_sp_update_progress($,check_ship_list,aux,"import");
            }
        }else if (_isNullOrEmpty(truck_no) && !_isNullOrEmpty(container_no)) {
            // 无车牌有集装箱-提空箱
            if (check_ship_list[0].shipment_type == '3') {
                //msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_no +"]'为海运运单,不能更新公路节点");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.sea_shipment_no_road_node", [header._row_num+1,shipment_no], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
            }else {
                var aux1 = common.hashMap();
                aux1.put("ship_event_code","empty_equipment_dispatched");
                aux1.put("container_no",container_no);  //箱号
                aux1.put("seal_no",seal_no); //封号
                aux1.put("tare_weight",tare_weight); //皮重
                aux1.put("empty_container_address",empty_container_address); //提箱地点
                aux1.put("empty_container_finish_time",empty_container_finish_time); //提箱时间
                common.tm_sp_update_progress($,check_ship_list,aux1,"import");
            }
        }else {
            // 有车牌有集装箱-派车+提空箱
            if (check_ship_list[0].shipment_type == '3') {
                //msg.add("第" + (header._row_num+1) + "行的运单["+ shipment_no +"]'为海运运单,不能更新公路节点");
                msg.add($.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.sea_shipment_no_road_node", [header._row_num+1,shipment_no], "默认内容"));
                wrong_delivery.add(shipment_no);
                continue;
            }else {
                // 派车
                var aux = common.hashMap();
                aux.put("ship_event_code","truck_vehicle_dispatching");
                aux.put("current_node",check_ship_list[0].current_node);
                aux.put("truck_no",truck_no);  //车牌号
                aux.put("driver_name",driver_name); //司机
                aux.put("driver_tel",driver_tel); //司机电话
                aux.put("local_etd",local_etd); //预计到厂时间
                common.tm_sp_update_progress($,check_ship_list,aux,"import");
                // 提空箱
                var aux1 = common.hashMap();
                aux1.put("ship_event_code","empty_equipment_dispatched");
                aux1.put("container_no",container_no);  //箱号
                aux1.put("seal_no",seal_no); //封号
                aux1.put("tare_weight",tare_weight); //皮重
                aux1.put("empty_container_address",empty_container_address); //提箱地点
                aux1.put("estimated_pickup_time",empty_container_finish_time); //提箱时间
                for (var k = 0; k < check_ship_list.length; k++) {
                    check_ship_list[k].current_node = 'truck_vehicle_dispatching';
                }
                common.tm_sp_update_progress($,check_ship_list,aux1,"import");
            }
        }
        //更新托盘数、数量、总功率
        var maps = common.hashMap();
        if(!common.isNullOrEmpty(header.qty)){
            maps.put("qty",header.qty);
            check_ship_list[0].put("qty",header.qty);
        }
         if(!common.isNullOrEmpty(header.power)){
            maps.put("power",header.power);
            check_ship_list[0].put("power",header.power);
        }
         if(!common.isNullOrEmpty(header.warehouse_remark)){
            maps.put("warehouse_remark",header.warehouse_remark);
            check_ship_list[0].put("warehouse_remark",header.warehouse_remark);
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",check_ship_list[0].shipment_no).set("warehouse_remark",header.warehouse_remark).update()

         }
         if(!common.isNullOrEmpty(pallets)){
            maps.put("pallets",pallets);
            check_ship_list[0].put("pallets",pallets);
        }
        if(!common.isNullOrEmpty(header.combined_current_grading)){
            //电流档位不为空更新电流档位
            $.queryService.createUpdate("tm_shipment").eq("shipment_no",check_ship_list[0].shipment_no).set("combined_current_grading",header.combined_current_grading).update()
        }
        logmsg("===更新1"+common.toJson(check_ship_list[0]))
        logmsg("===更新2"+maps.size())
        if (maps.size()>0){
            logmsg("===更新3"+common.toJson(check_ship_list[0]))
            if(check_ship_list[0].order_type.indexOf("国内")>=0 && check_ship_list[0].execute_bu=="CMBU"){
               var ors= $.queryService.select("tm_order_release").eq("id",check_ship_list[0].order_release_id).findAll("or_generate_source")
               if(ors.size()>0){
                   if(ors[0].or_generate_source=='scp'){
                       //来源是scp发货通知的
                       if(check_ship_list[0].equipment && check_ship_list[0].equipment.indexOf('按托')>=0){
                           logmsg("===更新前的运单为"+common.toJson(check_ship_list[0]))
                           //公路按托的才可以更新总功率等
                           $.queryService.update('tm_shipment', check_ship_list[0]);
                       }
                   }else{
                       logmsg("===更新前的运单为"+common.toJson(check_ship_list[0]))
                       $.queryService.update('tm_shipment', check_ship_list[0]);
                   }
               }
            }
            //$.queryService.createUpdate("tm_shipment").eq("shipment_no",shipment_no).eq("order_type","国内组件").set(maps).update();
        }

    }

    // 返回信息
    var msgs = org.apache.commons.lang.StringUtils.join(msg.toArray(), ",")
    if (wrong_delivery.length <= 0) {
        response.code = 'none';
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.import_success")
    }else {
        response.messageType = "error"
        logger.debug('本次共导入'+rows.size()+'条数据，导入失败共'+wrong_delivery.length+'条，错误信息：'+msgs);
        //response.message = '本次共导入'+rows.size()+'条数据，导入失败共'+wrong_delivery.length+'条，错误信息：'+msgs
        var args= [rows.size(),wrong_delivery.length,msgs];
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.import_report", args, "默认内容");
        //response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_dispatching_information_import.import_report",[rows.size(),wrong_delivery.length,msgs],'默认内容')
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
//运单-陆运调度信息导出
common.mdGetLineDest=function ($,data) {

    var source_location_name_list=  $.queryService.select("tm_shipment_line").eq("shipment_id",data.id).findAll("source_location_name")
    logmsg("=======明细为"+common.toJson(source_location_name_list))
    if (source_location_name_list.length){
        //使用明细的始发地
        var set = new java.util.HashSet()
        source_location_name_list.forEach(function (xid) {
            set.add(xid.source_location_name)
        })
        logmsg("=======set为"+common.toJson(set))
        if (set.size()>0){
            return  set.toString().replace("[","").replace("]","").replaceAll(",","/").replaceAll("\\s*","")
        }else{
            return data.source_location_name
        }
    }else{
        return data.source_location_name
    }
}
//运单查询-修改派车信息--打开panel
actions.tm_open_update_pc_info_panel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]

    //构造数据
    var list = $.queryService.select("tm_shipment").eq("id",row.id).findAll("truck_no","driver_name","driver_tel","container_no","seal_no","empty_container_finish_time","empty_container_address","pallets","power","qty","combined_current_grading");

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
//运单-修改派车信息-确认
actions.tm_update_dispatcher = function($,namespace,request,response){
    var aux = request.body.aux;
    var update_dispatcher_info=aux.update_dispatcher_info
    logmsg("=====填写的信息为"+common.toJson(update_dispatcher_info))

    //运单信息
    var rows=aux.rows
    //非海运段
    if (rows[0].shipment_type!='3'){
        var update_map=common.hashMap(
            "truck_no",update_dispatcher_info.truck_no,
            "driver_name",update_dispatcher_info.driver_name,
            "driver_tel",update_dispatcher_info.driver_tel,
            "container_no",update_dispatcher_info.container_no,
            "seal_no",update_dispatcher_info.seal_no,
            "pallets",update_dispatcher_info.pallets,
            "empty_container_finish_time",update_dispatcher_info.empty_container_finish_time,
            "empty_container_address",update_dispatcher_info.empty_container_address,
            "power",update_dispatcher_info.power,
            "qty",update_dispatcher_info.qty,
            "combined_current_grading",update_dispatcher_info.combined_current_grading
        )
        //增加派车信息修改记录
        var log_map=common.hashMap(
            "shipment_id",rows[0].id,
            "shipment_no",rows[0].shipment_no,
            "truck_no",update_dispatcher_info.truck_no,
            "driver_name",update_dispatcher_info.driver_name,
            "driver_tel",update_dispatcher_info.driver_tel,
            "container_no",update_dispatcher_info.container_no,
            "seal_no",update_dispatcher_info.seal_no,
            "pallets",update_dispatcher_info.pallets,
            "empty_container_finish_time",update_dispatcher_info.empty_container_finish_time,
            "empty_container_address",update_dispatcher_info.empty_container_address
        )
        $.queryService.insert("md_dispatch_change_log",log_map);
         //新增车辆和司机信息
         if (common.isNullOrEmpty(update_dispatcher_info.driver_tel)){
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_bl_event_check_for_layout.driver_tel_not_empty");
         }
         common.creat_driver_vehicle($, update_dispatcher_info, rows);
         logmsg("===更新的map为"+common.toJson(update_map))
         var update;
         if(rows[0].order_type.indexOf("国际")>=0){
             update = $.queryService.createUpdate("tm_shipment").eq("order_release_id",rows[0].order_release_id);
         }else{
             update = $.queryService.createUpdate("tm_shipment").eq("shipment_no",rows[0].shipment_no);
         }
         for (var key in update_map) {
                if (key=="truck_no"){
                    //更新车牌号时更新对应的订单
                    var shipment_id_list_all=common.arrayList()
                    shipment_id_list_all.add(rows[0].id)
                    common.update_or_truck_no($,shipment_id_list_all,update_map[key])
                }
                if(key=='power' || key=='qty' || key=='pallets'){
                    //功率和数量,只有国内组件有
                    if(rows[0].order_type.indexOf("国内")>=0 && rows[0].execute_bu=="CMBU"){
                        var ors= $.queryService.select("tm_order_release").eq("id",rows[0].order_release_id).findAll("or_generate_source")
                        if(ors.size()>0){
                            if(ors[0].or_generate_source=='scp'){
                                //来源是scp发货通知的
                                if(rows[0].equipment && rows[0].equipment.indexOf('按托')>=0){
                                    //公路按托的才可以更新总功率等
                                    update.set(key,update_map[key]);
                                }
                            }else{
                                update.set(key,update_map[key]);
                            }
                        }
                    }else{
                        update.set(key,update_map[key]);
                    }
                }else{
                    update.set(key,update_map[key]);
                }
            }
         update.update()
        if(rows[0].order_type.indexOf("国内")>=0){
            logger.info("进入修改托盘异步=================")
            //修改托盘调用异步,重新计费
            var shipmentUpTask = $.queryService.select("tm_shipment").eq("shipment_no",rows[0].shipment_no).findAll();
            var sendList=[];//定义object数组
            sendList.push(shipmentUpTask[0]);
            //异步调用费率方法
            $.createTaskExecutor('updataPalletBillTask').execute(sendList);
        }
    }
    var deleteTbushipment=common.arrayList();//支架调用wms
    var update_list=$.queryService.select("tm_shipment_query").eq("order_release_id",rows[0].order_release_id).findAll()
    try { //调用装车计划接口并生成日志
        if (update_list.length){
            var push_list=common.arrayList()
            update_list.forEach(function (item){
                if( (item.shipemnt_type=='1' || item.shipemnt_type=='3' || item.shipemnt_type=='5' || item.shipemnt_type=='6' || item.shipemnt_type=='7') && item.execute_bu=='CMBU'){
                    push_list.add(item)
                }
                //支架运单
                if(item.execute_bu=="TBU"){
                    if(item.order_type=='国内支架' && item.data_source!='input'){
                        deleteTbushipment.add(item)

                    }else if(item.order_type=='国际支架' && item.shipment_type=='2' && item.data_source!='input'){//国际拖车段才会传输wms
                        deleteTbushipment.add(item)
                    }
               }
            })
            logmsg("====修改派车信息要重新推送的节点数据为"+common.toJson(push_list))
            if(push_list.size()>0){
                common.tm_resolve_loading_plan_result($,push_list)
            }
        }
    } catch (e) {
        logmsg("=======修改派车信息调用装车计划接口报错为"+e)
    }

     //运单更新,支架调用wms
     if(deleteTbushipment.size()>0){
        try {
            logmsg("====支架更新调度装车计划接口参数为"+common.toJson(deleteTbushipment))
            common.loading_plan_to_wms ($,  deleteTbushipment, "U");
        } catch (e) {
            logmsg("====支架更新调度装车计划接口报错为"+e)
        }
     }
     var truck_shipment_id_list=common.arrayList()
    rows.forEach(function (row){
        if(row.send_zc_email=="1"){
            truck_shipment_id_list.add(row.id)
        }
    })
    if(truck_shipment_id_list.size()>0){
        //查询运单信息
        var truck_shipment_list=$.queryService.select("tm_shipment_query").in("id",truck_shipment_id_list).findAll()
        var truck_map = truck_shipment_list.stream().collect(Collectors.groupingBy(function (row) {
            return row.source_location_id==null?"":row.source_location_id
        }));
        truck_map.forEach(function (key,list){
            //按照起始地分组发送邮箱
            common.sp_send_email_to_source_location($,list,"修改")
        })
    }
    response.code = "none";
    response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_update_fob.success");
}
//运单查询-查看派车信息修改记录--打开panel
actions.tmDispatchChangeLogOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //构造数据
    var list=$.queryService.select("md_dispatch_change_log").eq("shipment_id",row.id).orderBy("insert_date", "DESC").findAll()
    response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        'name': 'bsDispatchChangeLogPanel',
        'value': {
            rows: list
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'bsDispatchChangeLogPanel.showDialog',
        'rawEventData': 'data'
    }))
}
//运单-运单确认
actions.tm_shipment_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var execute_bu=rows[0].execute_bu

    //20250430 gaoyang 确认前确认获取所有段运单信息
    var confirmOrIdList = common.arrayList();
    var shipmentIdList = common.arrayList();
    var tbuOverseaIdList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      confirmOrIdList.add(rows[i].order_release_id)
      shipmentIdList.add(rows[i].id)
    }
    var allBsData = $.queryService.select("tm_shipment").in("order_release_id", confirmOrIdList).isNull("log_confirm_time").eq("execute_bu",rows[0].execute_bu).findAll();
    if(rows[0].order_type.indexOf("国内")>=0 || execute_bu=='TBU'){
        //国内的单据使用运单号查询
        allBsData = $.queryService.select("tm_shipment").in("id", shipmentIdList).isNull("log_confirm_time").eq("execute_bu",rows[0].execute_bu).findAll();
    }
    //判断执行bu
    var shipment_id_list=common.arrayList()
    var successBsNoList=common.arrayList()
    var errorOrNoMap2 = common.hashMap();
    var errorBsNoList1 = common.arrayList();//已确认状态
    var errorBsNoList2 = common.arrayList();//车牌号为空，不能确认
    var errorBsNoList3 = common.arrayList();//未生成回单
    var errorBsNoList4 = common.arrayList();//回单未上传文件
    var errorBsNoList5 = common.arrayList();//对应拖车段车牌号为空，不能确认
    var errorBsNoList6 = common.arrayList();//回单未确认,不能进行此操作
    var podConfirmL=common.arrayList();
    if (execute_bu=='TBU'){
        //支架的当做物料确认
        allBsData.forEach(function (row) {
            shipment_id_list.add(row.id)
            successBsNoList.add(row.shipment_no)
            if (row.order_type=='国内支架' && row.current_node!='customer_sign'){
                //国内运单已签收才能物流确认
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_shipment_confirm.current_node_not_customer_sign", [row.shipment_no], "默认内容");
            }
            if(row.order_type.indexOf("国际")>=0){
                tbuOverseaIdList.add(row.id)
            }
           //国内，运单确认同时，调用回单确认
           if(row.order_type=='国内支架'){
              //查询是否存在回单信息
            var podLits=$.queryService.select("tm_lw_pod").eq("shipment_id",row.id).findAll();
             if(podLits.size==0){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_shipment_confirm.pod_no", [row.shipment_no], "默认内容");
             }else{
                podLits.forEach(function (pod) {
                    if(pod.sign_status!="正常签收" && pod.sign_status!="异常签收"){
                        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_shipment_confirm.pod_not_sign", [pod.pod_no], "默认内容");
                      }
                })
             }
             podConfirmL=podLits;
           }
        })
        if(podConfirmL.size()){
            //调用确认公共方法
            common.tub_pod_common_confirm($, podConfirmL);
        }

        //判断是否要生成结算单
        var base_manage_list=$.queryService.select("tm_base_active_query").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
        try {
          // actions.tm_shipment_rebms2($,namespace, request, response);
          common.tm_shipment_billing2($,allBsData)
        } catch (e) {
          logmsg("====调用重新计费，自动计费："+e)
        }

        //都更新为确认状态
        $.queryService.createUpdate("tm_shipment").in("id", shipment_id_list)
            .set("confirm_status", "CONFIRMED")
            .set("log_confirm_status", "CONFIRMED")
            .set("log_confirm_user", $.userName)
            .set("log_confirm_time", common.now())
            .update()
        if(tbuOverseaIdList.size()>0){
            //国际业务运单确认运营确认时间也加上
            $.queryService.createUpdate("tm_shipment").in("id", tbuOverseaIdList)
                .set("opr_confirm_status", "CONFIRMED")
                .set("opr_confirm_user", $.userName)
                .set("opr_confirm_time", common.now())
                .update()
        }
        common.tm_generate_settlement($,execute_bu,shipment_id_list,base_manage_list,null);
        //====运单确认的时候调用计费功能，自动计费======
    }else{
        for (var ii = 0; ii < allBsData.length; ii++) {
          var row = allBsData[ii]
          if(row.confirm_status=='CONFIRMED'){
            errorBsNoList1.add(row.shipment_no)
            continue;
            // throw '已确认状态,不能重复确认,请检查'
          }
          //250521 gaoyang 增加车牌号校验
          if (row.shipment_type == '1' || row.shipment_type == '2') {
            if (common.isNullOrEmpty(row.truck_no)) {
              errorBsNoList2.add(row.shipment_no);
              errorOrNoMap2.put(row.order_no, 1);
              continue;
              // throw '运单['+ row.shipment_no +']的车牌号为空，不能确认'
            }
          }
          if(row.order_type.indexOf("国内")>=0){
            var pod_list=$.queryService.select("tm_lw_pod").eq("shipment_id",row.id).findAll("id","confirm_status","pod_status","image_group")
            if(execute_bu=='CMBU' || execute_bu=='MMBU'){
              if(pod_list.size()<=0){
                errorBsNoList3.add(row.shipment_no);
                continue;
                // throw row.shipment_no+'未生成回单,不能确认,请检查'
              }else{
                var flag4 = false;
                for (var jj = 0; jj < pod_list.length; jj++) {
                  var pod = pod_list[jj]
                  /*if(pod.confirm_status!='CONFIRMED'){
                    throw row.shipment_no+'的回单未确认,不能进行此操作,请检查'
                  }*/
                  //hss 检查回单是否上传,上传了pod文件就可以确认;
                  if(pod.pod_status=="unuploaded" || common.isNullOrEmpty(pod.image_group)){
                    errorBsNoList4.add(row.shipment_no);
                    flag4 = true;
                    break;
                    // throw row.shipment_no+'的回单未上传文件,不能进行确认,请检查'
                  }
                }
                if (flag4) {
                  continue;
                }
              }
            }else if(execute_bu=='ESBU'){
              if(pod_list.size()<=0){
                errorBsNoList3.add(row.shipment_no);
                continue;
                // throw row.shipment_no+'未生成回单,不能确认,请检查'
              }else{
                var flag4 = false;
                for (var jj = 0; jj < pod_list.length; jj++) {
                  var pod = pod_list[jj]
                  if(pod.confirm_status!='CONFIRMED'){
                    errorBsNoList6.add(row.shipment_no)
                    flag4 = true;
                    break;
                    // throw row.shipment_no+'的回单未确认,不能进行此操作,请检查'
                  }
                }
                if (flag4) {
                  continue;
                }
              }
            }
          }
          shipment_id_list.add(row.id)
          successBsNoList.add(row.shipment_no)
        }
        var otherErrorIdList = common.arrayList();
        if (errorOrNoMap2.size() > 0) {
          for (var ii = 0; ii < allBsData.length; ii++) {
            var row = allBsData[ii]
            var flag2 = false;
            for (var j = 0; j < errorBsNoList2.length; j++) {
              if (errorBsNoList2[j] == row.shipment_no) {
                flag2 = true;
                break;
              }
            }
            if (flag2) {
              continue;
            }
            for (var key in errorOrNoMap2) {
              if (row.order_no == key) {
                otherErrorIdList.add(row.id);
                errorBsNoList5.add(row.shipment_no);
              }
            }
          }
        }
        if (otherErrorIdList.length > 0) {
          for (var i = 0; i < shipment_id_list.length; i++) {
            for (var j = 0; j < otherErrorIdList.length; j++) {
              if (otherErrorIdList[j] == shipment_id_list[i]) {
                shipment_id_list.remove(i);
                i--;
                break;
              }
            }
          }

          for (var i = 0; i < successBsNoList.length; i++) {
            for (var j = 0; j < errorBsNoList5.length; j++) {
              if (errorBsNoList5[j] == successBsNoList[i]) {
                successBsNoList.remove(i);
                i--;
                break;
              }
            }
          }
        }
        if (shipment_id_list.length > 0) {
          try {
            // actions.tm_shipment_rebms2($,namespace, request, response);
            common.tm_shipment_billing2($,allBsData)
          } catch (e) {
            logmsg("====调用重新计费，自动计费："+e)
          }
          $.queryService.createUpdate("tm_shipment").in("id", shipment_id_list)
          .set("confirm_status", "CONFIRMED")
          .set("log_confirm_status", "CONFIRMED")
          .set("log_confirm_user", $.userName)
          .set("log_confirm_time", common.now())
          .set("confirm_time", common.now())
          .update()
          common.tm_generate_settlement($,execute_bu,shipment_id_list,base_manage_list,null)
          if(execute_bu=='CMBU' || execute_bu=='MMBU'){
            //组件和主材,判断是否要新增或更新回单
            common.check_pod_status($,rows,execute_bu)
          }
        }
    }
    //对应回单也进行确认; hss 运单确认和取消确认不要联动回单，只是检查回单；
    /*var pod_list=$.queryService.select("tm_lw_pod").in("shipment_id",shipment_id_list).findAll("id")
    if(pod_list.size()>0){
        var pod_id_list=common.arrayList()
        pod_list.forEach(function (item){
            pod_id_list.add(item.id)
        })
        $.queryService.createUpdate("tm_lw_pod")
            .in("id",pod_id_list)
            .set("confirm_status","CONFIRMED")
            .update();
    }*/
    var message = ''
    if (errorBsNoList1.length > 0) {
      message = (message=='')? ('运单'+errorBsNoList1+'为已确认状态,不能重复确认,请检查') : (message+';运单'+errorBsNoList1+'为已确认状态,不能重复确认,请检查')
    }
    if (errorBsNoList2.length > 0) {
      message = (message=='')? ('运单'+errorBsNoList2+'的车牌号为空，不能确认') : (message+';运单'+errorBsNoList2+'的车牌号为空，不能确认')
    }
    if (errorBsNoList3.length > 0) {
      message = (message=='')? ('运单'+errorBsNoList3+'未生成回单,不能确认,请检查') : (message+';运单'+errorBsNoList3+'未生成回单,不能确认,请检查')
    }
    if (errorBsNoList4.length > 0) {
      message = (message=='')? ('运单'+errorBsNoList4+'的回单未上传文件,不能进行确认,请检查') : (message+';运单'+errorBsNoList4+'的回单未上传文件,不能进行确认,请检查')
    }
    if (errorBsNoList5.length > 0) {
      message = (message=='')? ('运单'+errorBsNoList5+'对应拖车段运单的车牌号为空，不能确认') : (message+';运单'+errorBsNoList5+'对应拖车段运单的车牌号为空，不能确认')
    }
    if (errorBsNoList6.length > 0) {
        message = (message=='')? ('运单'+errorBsNoList6+'对应回单未确认,不能确认') : (message+';运单'+errorBsNoList6+'对应回单未确认,不能确认')
    }

    if (successBsNoList.length > 0 && message == '') {
      response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_shipment_confirm.success");
      response.code = "none";
    }else if (successBsNoList.length > 0 && message != '') {
      response.message = '运单'+ successBsNoList +'操作成功;其中失败：' + message;
      response.code = "error";
    }else if (message != '') {
      response.message = '失败：'+message;
      response.code = "error";
    }else {
      response.message = '操作失败';
      response.code = "error";
    }
}
//运单-退回到订单时候查询是否存在异常信息
actions.back_abnormal_event_serach = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_id_list=common.arrayList()
    var eventShipment = new java.util.HashSet();//所有运单号
    var eventList=common.arrayList();//异常头id
    var header = common.hashMap();//头
    var shipment_truck = common.arrayList();
    var isEvent=false;
    var isTruck=false;
    rows.forEach(function (row) {
        if(!common.isNullOrEmpty(row.order_release_id)){
            order_release_id_list.add(row.order_release_id)
        }
        if (row.order_type.indexOf('国内')>=0 && !common.isNullOrEmpty(row.truck_no)) {
          shipment_truck.add(row.shipment_no);
        }
    })
    if (order_release_id_list.length<=0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.no_order_release");
    }
    var shipments=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list).findAll();
    shipments.forEach(function (shipment) {
         //根据运单号查询异常信息
         var abnormalS=$.queryService.select("tm_abnormal_event").eq("shipment_no",shipment.shipment_no).findAll();
         abnormalS.forEach(function (aux) {
            eventShipment.add(aux.shipment_no);
            eventList.add(aux.id)
         })

    })
    logger.info("eventShipment==="+eventShipment)
    //判断是否存在异常
    if(eventShipment.size()>0){
        isEvent=true;
        header.shipment_list=eventShipment;
    }
    if (shipment_truck.length > 0) {
      isTruck=true;
      header.shipment_truck=shipment_truck;
    }
    logger.info("isEvent==="+isEvent)
    header.is_event=isEvent;
    header.is_truck=isTruck;
    header.event_list=eventList;
  //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "deleteEvent",
        value: header
    };
}


//运单-退回到订单
actions.tm_back_to_order_release = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_id_list=common.arrayList()
    var aux = request.body.aux;
    rows.forEach(function (row) {
        if(!common.isNullOrEmpty(row.order_release_id)){
            order_release_id_list.add(row.order_release_id)
        }
    })
    if (order_release_id_list.length<=0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.no_order_release");
    }
    var shipments=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list).findAll()
    var shipment_id_list=common.arrayList()
    var delete_shipment_list=common.arrayList()
    var deleteTbushipment=common.arrayList();//支架删除list
    var podList=common.arrayList();//删除回单list
    var abnormalEvent = common.arrayList();//异常管理list
    var deleteTbuInlandMeandateList = common.arrayList();//TBU删除委托书发送记录list
    var deleteCmbuMmbuInlandMeandateList = common.arrayList();//CmbuMmbu删除委托书发送记录list
    var deleteEsbuInlandMeandateList = common.arrayList();//ESBU删除委托书发送记录list
    var truck_shipment_id_list = common.arrayList();
    shipments.forEach(function (shipment) {
        if(shipment.push_wms_flag!="0" && shipment.execute_bu=='CMBU'){
            shipment.put("push_wms_flag","2")
            delete_shipment_list.add(shipment)

        }else if(shipment.execute_bu=="TBU"){
            if(shipment.wms_status=="1"){
                throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.wms_status");
            }
            if(shipment.push_wms_flag!="0"){
                if(shipment.order_type=='国内支架'){
                    deleteTbushipment.add(shipment)

                 }else if(shipment.order_type=='国际支架' && shipment.shipment_type=='2'){//国际拖车段才会传输wms
                    deleteTbushipment.add(shipment)
                 }
            }

       }
       //删除回单：组件 hhs20250317
       if((shipment.execute_bu=='CMBU' || shipment.execute_bu=='MMBU') && shipment.order_type.indexOf("国内")>=0){
        var last_str=shipment.bl_no.substring(shipment.bl_no.lastIndexOf("-"),shipment.bl_no.length)
        logmsg("===最后两位为"+last_str)
        if(last_str.toUpperCase()=='-D' || last_str.toUpperCase()=='-R' || last_str.toUpperCase()=='-Y' || last_str.toUpperCase()=='-Z'){
            podList.add(shipment.id)
        }
      }else if(shipment.execute_bu=='TBU' &&  shipment.data_source=='input'){
             podList.add(shipment.id)
      }
      shipment_id_list.add(shipment.id)
      if (shipment.confirm_status=='CONFIRMED'){
          //throw "运单["+shipment.shipment_xid+"]已确认,不能退回"
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.confirmed", [shipment.shipment_no], "默认内容");
      }else if (shipment.order_type=="国内支架" && !_isNullOrEmpty(shipment.send_email_date)) {
          //throw "运单["+shipment.shipment_xid+"]已发送委托书，不能退回"
          throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.have_wts", [shipment.shipment_no], "默认内容");
      }

      if (shipment.order_type.indexOf("国内")>=0 && !common.isNullOrEmpty(shipment.send_email_date)) {
        if (shipment.execute_bu == 'TBU') {
          deleteTbuInlandMeandateList.add(shipment);
        }else if (shipment.execute_bu == 'CMBU' || shipment.execute_bu == 'MMBU') {
          deleteCmbuMmbuInlandMeandateList.add(shipment);
        }else if (shipment.execute_bu == 'ESBU') {
          deleteEsbuInlandMeandateList.add(shipment);
        }
      }

      if(shipment.send_zc_email=='1'){
          truck_shipment_id_list.add(shipment.id)
      }
    })
    //删除节点明细
    $.queryService.delete("tm_shipment_event").in("shipment_id",shipment_id_list).execute();
    if(delete_shipment_list.size()>0){
        try {
            logmsg("====取消调度装车计划接口参数为"+common.toJson(delete_shipment_list))
            common.tm_resolve_loading_plan_result($, delete_shipment_list)
        } catch (e) {
            logmsg("====取消调度装车计划接口报错为"+e)
        }
        //尝试调用承运商运输任务接口
        var task001 = $.newTaskContext('carrier_transport_sync_task')
        var args001=[]
        args001[0]=delete_shipment_list
        $.task(task001, args001)
    }
    //删除运单,支架调用wms
    if(deleteTbushipment.size()>0){
        try {
            logmsg("====支架取消调度装车计划接口参数为"+common.toJson(deleteTbushipment))
            common.loading_plan_to_wms ($,  deleteTbushipment, "D");
        } catch (e) {
            logmsg("====支架取消调度装车计划接口报错为"+e)
        }
    }
   //===删除异常反馈信息===
   if(!common.isNullOrEmpty(aux) && !common.isNullOrEmpty(aux.event_list) && aux.event_list.length>0){
        logger.info("aux==="+aux.event_list.length)
       //删除头和明细
       $.queryService.delete("tm_abnormal_event").in("id",aux.event_list).execute()
       $.queryService.delete("tm_abnormal_event_cost").in("abnormal_event_id",aux.event_list).execute()
    }
    //删除回单信息
    if(podList.size()>0){
        $.queryService.delete("tm_lw_pod").in("shipment_id",podList).execute()
    }
    //删除委托书发送记录
    if (deleteTbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteTbuInlandMeandateList;
      try {
        actions.deleteTmTbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmTbuInlandMeandate================e============2================" + e)
      }
    }
    if (deleteCmbuMmbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteCmbuMmbuInlandMeandateList;
      try {
        actions.deleteTmCmbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmCmbuInlandMeandate================e============2================" + e)
      }
    }
    if (deleteEsbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteEsbuInlandMeandateList;
      try {
        actions.deleteTmCmbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmCmbuInlandMeandate====esbu============e============2================" + e)
      }
    }
    //储能给仓库发邮件
    if(truck_shipment_id_list.size()>0){
        //查询运单信息
        var truck_shipment_list=$.queryService.select("tm_shipment_query").in("id",truck_shipment_id_list).findAll()
        var truck_map = truck_shipment_list.stream().collect(Collectors.groupingBy(function (row) {
            return row.source_location_id==null?"":row.source_location_id
        }));
        truck_map.forEach(function (key,list){
            //按照起始地分组发送邮箱
            common.sp_send_email_to_source_location($,list,"取消")
        })
    }
    //删除运单
    $.queryService.delete("tm_shipment").in("id",shipment_id_list).execute();
    //添加删除运单明细
    $.queryService.delete("tm_shipment_line").in("shipment_id",shipment_id_list).execute();
    //更新订单状态为取消调度
    $.queryService.createUpdate("tm_order_release").in("id", order_release_id_list)
        .set("dispatch_status", "OR_PLANNED_CANCEL").update()
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.success")
}

//运单管理-运单关闭
actions.tm_close_shipment = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;

    var close_reason = aux.close_reason;
    if (_isNullOrEmpty(close_reason)) {
        //throw '关闭原因不能为空'
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_close_shipment.close_reason_not_empty")
    }

    // 1、国际国内支架运单分离，分别判断是否生成结算单，处理阶段不为承运商的报错
    var orIdList = common.arrayList();
    var bsNoList = common.arrayList();
    var bsIdList = common.arrayList();
    var blNoList = new java.util.HashSet();
    for (var i = 0; i < rows.length; i++) {
      if (rows[i].order_type.indexOf('国内') == 0) {
        //国内业务不处理其他相同订单生成的运单数据(适配按托调度的运单)
        bsNoList.add(rows[i].shipment_no)
        bsIdList.add(rows[i].id)
      }else {
        orIdList.add(rows[i].order_release_id);
      }
      blNoList.add(rows[i].bl_no);
    }
    var settlementList = common.arrayList();
    var shipmentList = common.arrayList();
    if (orIdList.length > 0) {
      var settlementList1 = $.queryService.select("tm_settlement").in("order_release_id",orIdList).findAll();
      settlementList.addAll(settlementList1);

      var shipmentList1 = $.queryService.select("tm_shipment").in("order_release_id",orIdList).findAll();
      shipmentList.addAll(shipmentList1);
    }
    if (bsNoList.length > 0) {
      var settlementList1 = $.queryService.select("tm_settlement").in("shipment_no",bsNoList).findAll();
      settlementList.addAll(settlementList1);

      var shipmentList1 = $.queryService.select("tm_shipment").in("shipment_no",bsNoList).findAll();
      shipmentList.addAll(shipmentList1);
    }
    var shipment_noList = common.arrayList();
    if (settlementList.length > 0) {
        var bsXidList = common.arrayList();
        for (var i = 0; i < settlementList.length; i++) {
            shipment_noList.add(settlementList[i].shipment_no);
            if (settlementList[i].settlement_stage != 'TRINA.SER_AUDIT') {
                bsXidList.add(settlementList[i].shipment_no);
            }
        }
        if (bsXidList.length > 0) {
            //throw '运单'+ bsXidList +'已发起审批，请联系审批人员驳回至承运商'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_close_shipment.shipment_settled", [bsXidList], "默认内容");
        }

        //获取后补费用明细
        var hbSettlementCostList = $.queryService.select("tm_settlement_cost").in("shipment_no", shipment_noList).eq("is_hb", "1").findAll();
        var hbBsNoSet = new java.util.HashSet()
        for (var i = 0; i < hbSettlementCostList.length; i++) {
          hbBsNoSet.add(hbSettlementCostList[i].shipment_no)
        }
        logmsg("==============hbBsNoSet.size()===========" + hbBsNoSet.size());
        if (hbBsNoSet.size() > 0) {
          throw '运单存在后补费用，无法关闭，请先驳回至承运商：'+hbBsNoSet;
        }
    }

    var shipmentNoList = common.arrayList()
    for (var i = 0; i < shipmentList.length; i++) {
      shipmentNoList.add(shipmentList[i].shipment_no)
    }
    // 2、删除结算单
    if (shipment_noList.length > 0) {
        $.queryService.delete("tm_settlement_cost").in("shipment_no",shipment_noList).execute();
        $.queryService.delete("tm_settlement_cost_share").in("shipment_no",shipment_noList).execute();
        // if (rows[0].execute_bu == 'TBU') {
        //   //仅TBU需要删除结算单，其他BU保留
          $.queryService.delete("tm_settlement").in("shipment_no",shipment_noList).execute();
        // }
    }
    if (shipmentNoList.length > 0) {
      $.queryService.delete("tm_shipment_cost").in("shipment_no",shipmentNoList).execute();
    }
    // 3、更新状态，记录关闭处理人、处理时间、关闭原因
    if (bsNoList.length > 0) {
      $.queryService.createUpdate("tm_shipment").in("shipment_no",bsNoList)
        .set("complete_status","CLOSED")
        .set("confirm_status","CLOSED")
        .set("bs_close_reason",close_reason)
        .set("bs_close_user",$.userName)
        .set("bs_close_time",common.now())
        .set("is_rate_bs",null)
        .update();
    }
    if (orIdList.length > 0) {
      $.queryService.createUpdate("tm_shipment").in("order_release_id",orIdList)
        .set("complete_status","CLOSED")
        .set("bs_close_reason",close_reason)
        .set("bs_close_user",$.userName)
        .set("bs_close_time",common.now())
        .set("is_rate_bs",null)
        .update();
      $.queryService.createUpdate("tm_order_release").in("id",orIdList)
        .set("is_rate_bs",null)
        .update();
    }
    // 4、检查按票计费单据
    var errorBlNoList = common.arrayList();
    blNoList.forEach(function (bl_no) {
        // 4.1、检查订单是否存在按票计费订单，有则退出，无则继续
        var checkOrList = $.queryService.select("tm_order_release").eq("bl_no",bl_no).findAll();
        var checkBsStatus = $.queryService.select("tm_order_release_bs_query").eq("bl_no",bl_no).findAll();
        if (checkOrList.length <= 0) {
          throw '出错，请刷新后重试'
        }
        if (checkOrList[0].order_type.toString().indexOf('国际') >= 0) {
          if (checkOrList.length == 1) {
            //4.2、若本提单只有一个订单，则取消关联的所有维度的异常

          }else {
            //4.3、若有则检查是否有未调度的订单
            var isRateBsOrId = null;
            for (var i = 0; i < checkOrList.length; i++) {
              if (checkOrList[i].dispatch_status != 'OR_PLANNED') {
                isRateBsOrId = checkOrList[i].id;
                break;
              }
            }
            if (!common.isNullOrEmpty(isRateBsOrId) && isRateBsOrId != null) {
              //有，则使用该订单
              $.queryService.createUpdate("tm_order_release")
              .eq("id", isRateBsOrId)
              .set("is_rate_bs", "1")
              .update()
            }else {
              //4.4、检查是否存在某个订单关联的所有运单均未关闭、未确认的订单
              for (var i = 0; i < checkOrList.length; i++) {
                isRateBsOrId = checkOrList[i].id;
                for (var j = 0; j < checkBsStatus.length; j++) {
                  if (checkBsStatus[j].order_no == checkOrList[i].order_no) {
                    if (checkBsStatus[j].bs__complete_status == 'COMPLETED' || checkBsStatus[j].bs__complete_status == 'CLOSED') {
                      isRateBsOrId = null;
                      break;
                    }
                  }
                }
                if (!common.isNullOrEmpty(isRateBsOrId) && isRateBsOrId != null) {
                  //有，则使用该订单
                  $.queryService.createUpdate("tm_order_release")
                  .eq("id", isRateBsOrId)
                  .set("is_rate_bs", "1")
                  .update()
                  $.queryService.createUpdate("tm_shipment")
                  .eq("order_release_id", isRateBsOrId)
                  .set("is_rate_bs", "1")
                  .update()
                  break;
                }
              }
              if (common.isNullOrEmpty(isRateBsOrId) || isRateBsOrId == null) {
                errorBlNoList.add(bl_no);
              }
            }
          }
        }
    })

    if (errorBlNoList.length > 0) {
      throw '本次关闭操作的运单包含提单'+ errorBlNoList +'的按票计费单据，且不存在其他未确认的运单，无法自动切换按票标识，请先任取取消确认一个无需关闭的柜/车对应的所有运单后再执行本操作'
    }

    //5、重新合计费用-直接置为0
    if (shipmentNoList.length > 0) {
      $.queryService.createUpdate("tm_shipment")
          .in("shipment_no",shipmentNoList)
          .set("total_actual_cost",0)
          .set("total_base_cost",0)
          .update();
    }
    response.none = 'none'
    response.message =$.getProject().getMessageSourceAccessor().getMessage("response.tm_close_shipment.closed_success");
}
//物流确认更新节点
common.tm_check_update_current_node=function ($,shipment_id_list,node){
    if (shipment_id_list.length){
        var list=$.queryService.select("tm_shipment_event").eq("current_code","truck_vehicle_dispatching").in("shipment_id", shipment_id_list).findAll("id")
        if (list.length){
            $.queryService.createUpdate("tm_shipment").in("id", shipment_id_list)
                .set("current_node",node)
                .update()
        }/*else{
            //throw shipment_id_list+'没有派车,不能进行确认'
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_shipment_confirm.not_dispatch_can_not_confirm");
        }*/
    }
}

//生成结算单的公共方法
common.tm_generate_settlement=function ($,execute_bu,shipment_id_list,base_manage_list,queryServiceA){
    if (!common.isNullOrEmpty($)) {
      queryServiceA = $.queryService
    }
    var list=queryServiceA.select("tm_shipment").in("id", shipment_id_list).findAll()
    var settlement_list=common.arrayList()
    var finish_shipment_no_list=common.arrayList()
    list.forEach(function (item){
        item.insert_date=common.now()
        item.update_date=null
        item.update_user=null
        item.settlement_stage="TRINA.SER_AUDIT"
        item.audit_status="TRINA.SH_FIN_NEW"
        if (execute_bu=='TBU'){
            //支架BU
            if (item.order_type.indexOf("国内")==0){
                var flag=true;
                base_manage_list.forEach(function (base){
                    if (base.des==item.business_type){
                        flag=false;
                    }
                })
                if (!flag && item.log_confirm_time && item.opr_confirm_time){
                    //业务类型在其中的,两个都确认才生成结算单
                    settlement_list.add(item)
                    finish_shipment_no_list.add(item.shipment_no)
                }else if(flag && item.log_confirm_time){
                    settlement_list.add(item)
                    finish_shipment_no_list.add(item.shipment_no)
                }
            }else if(item.order_type.indexOf("国际")==0){
                //确认状态都为已确认则生成结算单
                if (item.inco_term && item.inco_term.indexOf("D")==0){
                    if(item.log_confirm_time && item.opr_confirm_time){
                        settlement_list.add(item)
                        finish_shipment_no_list.add(item.shipment_no)
                    }
                }else{
                    if (item.log_confirm_time){
                        settlement_list.add(item)
                        finish_shipment_no_list.add(item.shipment_no)
                    }
                }
            }
        }else{
            //其他BU
            settlement_list.add(item)
            finish_shipment_no_list.add(item.shipment_no)
        }

    })
    logmsg("===要生成的结算单列表为"+common.toJson(settlement_list))
    if (settlement_list.length){
        queryServiceA.batchInsert("tm_settlement", settlement_list);
        //生成结算单时结算单明细赋值
        common.generate_settlement_cost($,settlement_list,queryServiceA)
        //触发匹配预算号
        var settlementNoListForMatchBudget = common.arrayList();
        for (var sei = 0; sei < settlement_list.length; sei++) {
          settlementNoListForMatchBudget.add(settlement_list[sei].shipment_no)
        }
        if (settlementNoListForMatchBudget.length > 0) {
          var settlement_cost_share_list=queryServiceA.select("tm_settlement_cost_share_with_shipment").in("shipment_no",settlementNoListForMatchBudget).findAll()
          var check_map=common.hashMap()
          var check_map2=common.hashMap()
          if (settlement_cost_share_list.length > 0) {
            common.match_tax_rate_erp_type($,settlement_cost_share_list,execute_bu)
            common.match_budget_id($,settlement_cost_share_list,check_map,check_map2,execute_bu)
          }
        }
    }
    if (finish_shipment_no_list.length){
        queryServiceA.createUpdate("tm_shipment").in("shipment_no", finish_shipment_no_list).ne("complete_status", "CLOSED")
            .set("complete_status", "COMPLETED").update()
    }
}

//装车计划同步wms-装车计划按钮
actions.tm_loading_plan = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    //调用装车计划接口公共方法
    common.tm_resolve_loading_plan_result($,rows)
    response.message = "推送成功";
}
/*装车计划公共方法*/
common.tm_resolve_loading_plan_result=function ($,rows,type) {
    var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
    var result=adapterProtocolService.outputs(null,"build_Loading_plan",rows);
    var resultData=common.tm_build_Loading_plan_information($,rows)
    var interface_log_map=common.hashMap()
    var fail_flag=false
    var fail_message=""
    logmsg("返回结果为"+result)
    logmsg("返回结果1为"+JSON.parse(result))
    logmsg("返回结果2为"+JSON.parse(result).data)
    var datas=JSON.parse(result).data
    datas.forEach(function (data) {
        if (data.code==200 || data.code=='200'){
            if(type=='delete'){
                $.queryService.createUpdate("tm_shipment").eq("shipment_no", data.shipmentXid)
                    .set("push_wms_flag", "0").update()
            }else{
                $.queryService.createUpdate("tm_shipment").eq("shipment_no", data.shipmentXid)
                    .set("push_wms_flag", "1").update()
            }
        }
        if (data.code!=200){
            fail_flag=true
            fail_message+=data.shipmentXid+data.msg
        }
    })
    if (fail_flag){
        interface_log_map.put("error_message",fail_message);	//异常信息
        interface_log_map.put("interface_status","20");	//接口状态-异常
    }else{
        interface_log_map.put("interface_status","10");	//接口状态-正常
    }
    interface_log_map.put("interface_code","build_Loading_plan");	//接口代码
    interface_log_map.put("interface_name","装车计划同步接口");	//接口描述
    interface_log_map.put("interface_type","HTTP");	//接口类型
    interface_log_map.put("external_system","WMS");	//外部系统
    interface_log_map.put("interface_way","发起");	//接口方式
    interface_log_map.put("request_data",resultData);	//请求报文
    interface_log_map.put("response_data",result);	//响应报文
    $.queryService.insert("tm_interface_log",interface_log_map);
}

/**
 * 亿海蓝公路发布订阅
 */
actions.tmElaneRoadSubscribe = function($, namespace, request, response){
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    //调用公路订阅公共方法
    var updateList=common.tmElaneRoadSubscribeCommon($,rows,aux)
    if (typeof updateList =='string'){
        response.message=updateList
        response.messageType='error'
    }else{
        response.message = "发布订阅:"+rows.length+" 条,成功:"+updateList.length+" 条"
    }
}
/**
 * 亿海蓝公路发布订阅公共方法
 */
common.tmElaneRoadSubscribeCommon = function($, rows,aux){
    var updateList = common.arrayList();
    var message=""
    var actual_eta_etd_time=""
    rows.forEach(function(row){
        var polCode = "";
        var podCode = "";
        var subscribeParams = common.hashMap();
        var referenceData = common.hashMap();

        if(common.isNullOrEmpty(row.truck_no)){
            //message= "运单号为"+row.shipment_gid+"车牌号为空,不能订阅"
            message=$.getProject().getMessageSourceAccessor().getMessage("response.tmElaneRoadSubscribeCommon.trcuk_no_is_empty", [row.shipment_no], "默认内容");
        }
        subscribeParams.put("traceNo", row.truck_no);
        subscribeParams.put("scac", "");
        subscribeParams.put("containerNo", "");
        subscribeParams.put("businessType", "");
        subscribeParams.put("routeType", "TRUCK");
        subscribeParams.put("requestId", row.shipment_no);
        var data_map=common.hashMap()
        data_map.put("shipmentId",common.isNullOrEmpty(row.bl_no)?row.booking_no:row.bl_no)
        subscribeParams.put("data", data_map);

        //查询运单明细
        var shipmentLines = $.queryService.select("tm_shipment_line_query").eq("shipment_id", row.id).findAll();
        if(shipmentLines.size()>0){
            //有明细的
            shipmentLines.forEach(function(shipmentLine){
                //明细始发地
                if (!common.isNullOrEmpty(shipmentLine.sour__elane_code)){
                    if(shipmentLine.sour__fence_status=='0'){
                        throw '明细始发地'+shipmentLine.sour__elane_code+'的地点获取电子围栏失败,请先维护基础数据再进行订阅'
                    }else{
                        polCode += shipmentLine.sour__elane_code + ",";
                        logmsg("=======明细起始地亿海蓝编码"+shipmentLine.sour__elane_code)
                    }
                }else if(!common.isNullOrEmpty(shipmentLine.source_location_id)){
                    //表示地址没同步,需要先进行同步
                    var location_list=$.queryService.select("md_location").eq("id",shipmentLine.source_location_id).findAll()
                    logmsg("=======查询到的地址数据为"+location_list.length)
                    if (location_list.length){
                        var result=common.mdLocationSyncToElane($,location_list[0],"12")
                        logmsg("=======同步返回的结果为"+result)
                        result = JSON.parse(result);
                        var task = $.newTaskContext('tm_update_elane_location_task')
                        var args=[]
                        args[0]=common.toJson(result)
                        args[1]=location_list[0]
                        //异步执行同步
                        $.task(task, args)
                        if(result.status == "0"){
                            location_list[0].put("elane_code", result.data.fenceNo)
                            location_list[0].put("fence_status", result.data.fenceStatus);
                            location_list[0].put("radius", result.data.radius);
                            location_list[0].put("shape", result.data.shape);
                            location_list[0].put("path", result.data.path);
                            if (!common.isNullOrEmpty(result.data.lat)){
                                location_list[0].put("elane_lat", result.data.lat)
                            }
                            if (!common.isNullOrEmpty(result.data.lng)){
                                location_list[0].put("elane_lng", result.data.lng)
                            }
                            if(result.data.fenceStatus=='0'){
                                throw '明细始发地'+result.data.fenceNo+'获取电子围栏失败,请先维护基础数据再进行订阅'
                            }else{
                                $.queryService.update("md_location", location_list[0]);
                                polCode += location_list[0].elane_code + ",";
                                logmsg("========polcode为"+polCode)
                            }
                        }
                    }
                }
                //明细目的地
                if (!common.isNullOrEmpty(shipmentLine.dest__elane_code)){
                    if(shipmentLine.dest__fence_status=='0'){
                        throw '明细目的地'+shipmentLine.dest__elane_code+'的地点获取电子围栏失败,请先维护基础数据再进行订阅'
                    }else{
                        podCode += shipmentLine.dest__elane_code + ",";
                        logmsg("=======明细目的地亿海蓝编码"+shipmentLine.dest__elane_code)
                    }

                }else if(!common.isNullOrEmpty(shipmentLine.dest_location_id)){
                    //表示地址没同步,需要先进行同步
                    var location_list=$.queryService.select("md_location").eq("id",shipmentLine.dest_location_id).findAll()
                    logmsg("=======查询到的地址数据为"+location_list.length)
                    if (location_list.length){
                        var result=common.mdLocationSyncToElane($,location_list[0],"12")
                        logmsg("=======同步返回的结果为"+result)
                        result = JSON.parse(result);
                        var task = $.newTaskContext('tm_update_elane_location_task')
                        var args=[]
                        args[0]=common.toJson(result)
                        args[1]=location_list[0]
                        //异步执行同步
                        $.task(task, args)
                        if(result.status == "0"){
                            location_list[0].put("elane_code", result.data.fenceNo)
                            location_list[0].put("fence_status", result.data.fenceStatus);
                            location_list[0].put("radius", result.data.radius);
                            location_list[0].put("shape", result.data.shape);
                            location_list[0].put("path", result.data.path);
                            if (!common.isNullOrEmpty(result.data.lat)){
                                location_list[0].put("elane_lat", result.data.lat)
                            }
                            if (!common.isNullOrEmpty(result.data.lng)){
                                location_list[0].put("elane_lng", result.data.lng)
                            }
                            if(result.data.fenceStatus=='0'){
                                throw '明细目的地'+result.data.fenceNo+'获取电子围栏失败,请先维护基础数据再进行订阅'
                            }else{
                                $.queryService.update("md_location", location_list[0]);
                                podCode += location_list[0].elane_code + ",";
                                logmsg("========podcode为"+podCode)
                            }

                        }
                    }
                }
            })
        }else{
            //无明细的使用头上的起始目的地
            //始发地
            if (!common.isNullOrEmpty(row.sour__elane_code)){
                if(row.sour__fence_status=='0'){
                    throw '始发地'+row.sour__elane_code+'的地点获取电子围栏失败,请先维护基础数据再进行订阅'
                }else{
                    polCode += row.sour__elane_code + ",";
                    logmsg("=======头起始地亿海蓝编码"+row.sour__elane_code)
                }
            }else if(!common.isNullOrEmpty(row.source_location_id)){
                //表示地址没同步,需要先进行同步
                var location_list=$.queryService.select("md_location").eq("id",row.source_location_id).findAll()
                logmsg("=======查询到的地址数据为"+location_list.length)
                if (location_list.length){
                    var result=common.mdLocationSyncToElane($,location_list[0],"12")
                    logmsg("=======同步返回的结果为"+result)
                    result = JSON.parse(result);
                    var task = $.newTaskContext('tm_update_elane_location_task')
                    var args=[]
                    args[0]=common.toJson(result)
                    args[1]=location_list[0]
                    //异步执行同步
                    $.task(task, args)
                    if(result.status == "0"){
                        location_list[0].put("elane_code", result.data.fenceNo)
                        location_list[0].put("fence_status", result.data.fenceStatus);
                        location_list[0].put("radius", result.data.radius);
                        location_list[0].put("shape", result.data.shape);
                        location_list[0].put("path", result.data.path);
                        if (!common.isNullOrEmpty(result.data.lat)){
                            location_list[0].put("elane_lat", result.data.lat)
                        }
                        if (!common.isNullOrEmpty(result.data.lng)){
                            location_list[0].put("elane_lng", result.data.lng)
                        }
                        if(result.data.fenceStatus=='0'){
                            throw '始发地'+result.data.fenceNo+'获取电子围栏失败,请先维护基础数据再进行订阅'
                        }else{
                            $.queryService.update("md_location", location_list[0]);
                            polCode += location_list[0].elane_code + ",";
                            logmsg("========polcode为"+polCode)
                        }

                    }
                }
            }
            //目的地
            if (!common.isNullOrEmpty(row.dest__elane_code)){
                if(row.dest__elane_code=='0'){
                    throw '目的地'+row.dest__elane_code+'的地点获取电子围栏失败,请先维护基础数据再进行订阅'
                }else{
                    podCode += row.dest__elane_code + ",";
                    logmsg("=======头目的地亿海蓝编码"+row.dest__elane_code)
                }
            }else if(!common.isNullOrEmpty(row.dest_location_id)){
                //表示地址没同步,需要先进行同步
                var location_list=$.queryService.select("md_location").eq("id",row.dest_location_id).findAll()
                logmsg("=======查询到的地址数据为"+location_list.length)
                if (location_list.length){
                    var result=common.mdLocationSyncToElane($,location_list[0],"12")
                    logmsg("=======同步返回的结果为"+result)
                    result = JSON.parse(result);
                    var task = $.newTaskContext('tm_update_elane_location_task')
                    var args=[]
                    args[0]=common.toJson(result)
                    args[1]=location_list[0]
                    //异步执行同步
                    $.task(task, args)
                    if(result.status == "0"){
                        location_list[0].put("elane_code", result.data.fenceNo)
                        location_list[0].put("fence_status", result.data.fenceStatus);
                        location_list[0].put("radius", result.data.radius);
                        location_list[0].put("shape", result.data.shape);
                        location_list[0].put("path", result.data.path);
                        if (!common.isNullOrEmpty(result.data.lat)){
                            location_list[0].put("elane_lat", result.data.lat)
                        }
                        if (!common.isNullOrEmpty(result.data.lng)){
                            location_list[0].put("elane_lng", result.data.lng)
                        }
                        if(result.data.fenceStatus=='0'){
                            throw '目的地'+result.data.fenceNo+'获取电子围栏失败,请先维护基础数据再进行订阅'
                        }else{
                            $.queryService.update("md_location", location_list[0]);
                            podCode += location_list[0].elane_code + ",";
                            logmsg("========podcode为"+podCode)
                        }
                    }
                }
            }
        }

        subscribeParams.put("polCode", polCode.substring(0, polCode.length-1));
        subscribeParams.put("podCode", podCode.substring(0, podCode.length-1));
        if(common.isNullOrEmpty(polCode) || common.isNullOrEmpty(podCode)){
            //message="运单号为"+row.shipment_gid+"明细的发货地或收货地为空,不能订阅"
            message=$.getProject().getMessageSourceAccessor().getMessage("response.tmElaneRoadSubscribeCommon.polcode_or_podcode_empty", [row.shipment_no], "默认内容");
        }
        if (aux && !common.isNullOrEmpty(aux.actual_delivery_time)){
            referenceData.put("LoadDate", common.formatDateTime(aux.actual_delivery_time, "yyyy-MM-dd HH:mm"));
            actual_eta_etd_time=common.formatDateTime(aux.actual_delivery_time, "yyyy-MM-dd HH:mm:ss")
        }else{
            referenceData.put("LoadDate", row.local_etd==null?null:common.formatDateTime(row.local_etd, "yyyy-MM-dd HH:mm"));
        }
        if (aux && !common.isNullOrEmpty(aux.actual_arrive_time)){
            referenceData.put("DischargeDate", common.formatDateTime(aux.actual_arrive_time, "yyyy-MM-dd HH:mm"));
            actual_eta_etd_time=common.isNullOrEmpty(actual_eta_etd_time)?common.formatDateTime(aux.actual_arrive_time, "yyyy-MM-dd HH:mm:ss"):actual_eta_etd_time+";"+common.formatDateTime(aux.actual_arrive_time, "yyyy-MM-dd HH:mm:ss")
        }else{
            referenceData.put("DischargeDate", row.local_eta==null?null:common.formatDateTime(row.local_eta, "yyyy-MM-dd HH:mm"));
        }
        subscribeParams.put("referenceData", referenceData);
        logmsg("陆运订阅接口请求参数为"+common.toJson(subscribeParams));
        // 陆运订阅接口调用
        if (common.isNullOrEmpty(message)){
            var subscribeResult=null;
            try {
                subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_road_subscribe", subscribeParams);
            } catch (e) {
                logmsg("======公路订阅报错为"+e)
            }
            if (!common.isNullOrEmpty(subscribeResult)){
                logmsg("====公路订阅返回参数为"+subscribeResult)
                subscribeResult = JSON.parse(subscribeResult);
                if(subscribeResult.state == 100 || subscribeResult.state == 209){
                    row.whether_subscribed = "1";
                    row.subscription_date = common.now();
                    row.query_id = subscribeResult.queryId;
                    row.actual_eta_etd_time=actual_eta_etd_time
                    updateList.add(row);
                }else{
                    message= subscribeResult.Message
                }
            }
        }
    })
    if (updateList.length){
        $.queryService.batchUpdate("tm_shipment", updateList, "whether_subscribed", "subscription_date", "query_id","actual_eta_etd_time");
    }
    if (common.isNullOrEmpty(message)){
        return updateList
    }else{
        return message
    }
}
//地点同步亿海蓝异步方法
tasks.tm_update_elane_location_task = function ($, taskContext, args) {
    logmsg("=========地点同步亿海蓝异步方法-开始")
    var result=JSON.parse(args[0]);
    var location=args[1]
    logmsg("=====result为"+result)
    logmsg("=====location为"+location)
    if(result.status == "0"){
        location.put("elane_code", result.data.fenceNo)
        location.put("fence_status", result.data.fenceStatus);
        location.put("radius", result.data.radius);
        location.put("shape", result.data.shape);
        location.put("path", result.data.path);
        if (!common.isNullOrEmpty(result.data.lat)){
            location.put("elane_lat", result.data.lat)
        }
        if (!common.isNullOrEmpty(result.data.lng)){
            location.put("elane_lng", result.data.lng)
        }
        $.queryService.update("md_location", location);
    }
}

/**
 * 亿海蓝公路取消订阅
 */
actions.tmElaneRoadSubscribeCancel = function($, namespace, request, response){
    var rows = request.body.selectedRows;
    var id_list=common.arrayList()
    rows.forEach(function (item){
        id_list.add(item.id)
    })
    //查询是否存在节点
    var node_list=$.queryService.select("tm_shipment_event").in("shipment_id",id_list).eq("data_source","elane").findAll("id")
    if(node_list.size()>0){
        //存在亿海蓝节点不能取消订阅
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tmElaneOceanSubscribeCancel.exsit_elane_node");
    }
    var map=common.hashMap()
    var message="";
    rows.forEach(function (item){
        map.put("queryId",item.query_id)
        //调用取消订阅接口
        var subscribeResult = $.getSpringBean("AdapterProtocolService").output(null, "elane_road_subscribe_cancel", map);
        subscribeResult = JSON.parse(subscribeResult);
        if (subscribeResult.state=100){
            //取消订阅成功,更新运单上的订阅信息
            $.queryService.createUpdate("tm_shipment").eq("id",item.id).set("whether_subscribed","0").set("subscription_date",null).set("query_id",null).update();
        }else{
            message+=item.order_base_no+subscribeResult.message+";"
        }
    })
    if(common.isNullOrEmpty(message)){
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tmElaneOceanSubscribeCancel.subscribe_cancel_success");
    }else{
        response.message = message;
        response.code = "error";
    }
}

/**
 * 亿海蓝公路地图接口
 * queryid来源于订单订阅时返回的数据
 */
actions.tmGetElaneRoadMap = function($, namespace, request, response){
    /*拼接地图url*/
    var row = request.body.selectedRows[0]
    var road_map =  common.get_preference($,'elane.road_map', '');
    var tenant_id =  common.get_preference($,'elane.tenant_id', '');
    var url=road_map+"?queryid="+row.query_id+"&tenantid="+tenant_id
    response.code = "open";
    response.data = {
        url: url
    }
}

/*插入基础订单节点明细公共方法*/
common.insertObEvent=function($,ob_item,aux,data_source){
    var map=common.hashMap()
    map.put("order_base_id",ob_item.id)
    map.put("data_source",data_source)
    map.put("bl_event_code",aux.ship_event_code)
    map.put("event_date",common.now())
    if(aux.ship_event_code=='truck_vehicle_dispatching'){
        //派车节点
        map.put("truck_no",aux.truck_no)
        map.put("driver",aux.driver_name)
        map.put("driver_tel",aux.driver_tel)
        map.put("early_pickup_date",aux.local_etd)
    }else if(aux.ship_event_code=='empty_equipment_dispatched'){
        //已提空箱节点
        map.put("container_no",aux.container_no)
        map.put("lead_seal_number",aux.seal_no)
        map.put("pickup_empty_box_place",aux.empty_container_address)
        map.put("pickup_empty_box_time",aux.empty_container_finish_time)
    }else if(aux.ship_event_code=='truck_arrive'){
        //已到厂节点
        map.put("actual_arrival_time",aux.actual_arrival_factory_time)
    }else if(aux.ship_event_code=='truck_departure'){
        //仓库已发货节点
        map.put("actual_delivery_time",aux.local_atd)
    }else if(aux.ship_event_code=='truck_entry'){
        //进港(到目的地)
        map.put("actual_dest_port_time",aux.local_ata)
    }else if(aux.ship_event_code=='loaded_on_vessel'){
        //装船完成
        map.put("actual_shipment_time",aux.actual_shipment_time)
    }else if(aux.ship_event_code=='vessel_departure'){
        //开船
        map.put("m_atd",aux.m_atd)
    }else if(aux.ship_event_code=='vessel_arrival'){
        //到达目的港
        map.put("actual_arrive_port_time",aux.m_ata)
    }else if(aux.ship_event_code=='customs_clearance'){
        //清关完成
        map.put("actual_clearance_time",aux.actual_clearance_time)
    }else if(aux.ship_event_code=='customer_signature'){
        //客户签收
        map.put("customer_sign_time",aux.customer_sign_time)
        map.put("image",aux.pod_file)
    }else if(aux.ship_event_code=='empty_committed'){
        //实际还箱
        map.put("back_empty_box_time",aux.back_empty_box_time)
    }
    $.queryService.insert("tm_bl_event",map);

}
//在途事件导入功能添加
actions.report_data_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var message='';
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        var list=common.arrayList()
        row=rows[i].header //头数据
        var shipments = $.queryService.select("tm_shipment").eq("shipment_no",row.sp__shipment_no).eq("execute_bu","CMBU").llike("order_type","国内").findAll();
        if(shipments.size()<=0){
            message+='根据运单号'+row.sp__shipment_no+'未在系统中查到对应运单,请检查'
        }else{
            row.put("ship_event_code",'report')
            common.tm_sp_update_progress($,shipments,row,"input")
        }
        logmsg("====导入的数据为"+common.toJson(row))

    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
    }
}

/**
* 查看物料明细
* 描述: 点击托盘查看，查看托盘对应的物料明细数据
* @param $
* @auth hss 20250220
*/
actions.shipment_item_pallet = function($, namespace, request, response) {
    logger.info("===================开始执行》查看物料明细数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var ids = aux.ids;
    var list = common.arrayList(); //list存放dataset数据集
    //查询托盘明细
    var data =$.queryService.select("tm_shipment_item").eq("shipment_line_id", ids).findAll();
    logger.info(data.size())
    list.addAll(data)
    //查询参数返回给费用明细页面
	response.code = "dataset";
	response.data = {
		name: "packingDetail",
		value: {
			"rows": list
		}
	};
 }


  /**
* 运单头调整账套
* 描述: 点击运单，调整账套信息。同时批量更新运单明细账套。
* @param $
* @auth hss 20250423
*/
actions.shipment_batch_update_account_set = function($, namespace, request, response) {
    logger.info("===================开始执行》修改账套数据========================")
    var actionData = request.body;
    var rows = actionData.selectedRows;//获取勾选数据
    var aux = actionData.aux;//获取弹出框数据
    var shipmentList =common.arrayList();
    var lineList = common.arrayList();
     //循环获取数据
     rows.forEach(function(row){

        row.put("clearing_company",aux.ac_set);
        //查询明细数据
        var dataList=$.queryService.select("tm_shipment_line").eq("shipment_id", row.id).findAll();
        if(row.execute_bu=='TBU'){
            //=======国内支架、国际支架: 账套_COPQ_项目号_F;注:海运段/铁路段/空运段,预算号需要加Sea
            if(row.business_type!="杂项业务" || row.is_cq_pq == "1"){
                var index = common.isNullOrEmpty(row.budget_number)?-1:row.budget_number.indexOf('_');
                var budgetNumber = index !== -1 ? row.budget_number.substring(index + 1) : '';
                var budgetNo =aux.ac_set+"_"+budgetNumber
                row.put("budget_number",budgetNo);//头上预算号
            }
            dataList.forEach(function(lns){
                lns.put("ac_set",aux.ac_set);
                //更新明细预算号
                if(lns.business_type!="杂项业务" || row.is_cq_pq == "1"){
                    var index =common.isNullOrEmpty(lns.budget_number)?-1: lns.budget_number.indexOf('_');
                    var budgetNumber = index !== -1 ? lns.budget_number.substring(index + 1) : '';
                    var budgetNo =aux.ac_set+"_"+budgetNumber
                    lns.put("budget_number",budgetNo);//明细预算号
                }
                lineList.add(lns)
            });
        }else{
            dataList.forEach(function(lns){
                lns.put("ac_set",aux.ac_set);
                lineList.add(lns)
            });
        }
        shipmentList.add(row);
     });
      //==更新运单头
      if (shipmentList.size()>0){
        $.queryService.batchUpdate("tm_shipment",shipmentList,"clearing_company","budget_number");
      }
      //==更新运单明细
      if (lineList.size()>0){
        $.queryService.batchUpdate("tm_shipment_line",lineList,"ac_set","budget_number");
      }
   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
 }


 /**
* 运单明细调整账套
* 描述: 点击托盘信息，调整账套
* @param $
* @auth hss 20250220
*/
actions.shipment_account_set_adjustment = function($, namespace, request, response) {
    logger.info("===================开始执行》修改账套数据========================")
    var queryService = $.getQueryService()
    var actionData = request.body;
    var rows = actionData.selectedRows;//获取勾选数据
    var aux = actionData.aux;//获取弹出框数据
     //循环获取数据
    var execute_bu=$.queryService.select("tm_shipment").eq("id",rows[0].shipment_id).findAll("execute_bu")[0].execute_bu
    logmsg("===执行bu为"+execute_bu)
     rows.forEach(function(row){
         if(execute_bu=='TBU'){
             var budgetNo= row.budget_number;
             if(row.business_type!="杂项业务"){
                 //更新明细预算号
                 var index = row.budget_number.indexOf('-');
                 var budgetNumber = index !== -1 ? row.budget_number.substring(index + 1) : '';
                 budgetNo =aux.ac_set+"_"+budgetNumber
             }
             //修改账套
             $.queryService.createUpdate("tm_shipment_line").set("ac_set",aux.ac_set).set("ac_set_source",'手动').set("budget_number",budgetNo).eq("id", row.id).update();
         }else{
             $.queryService.createUpdate("tm_shipment_line").set("ac_set",aux.ac_set).set("ac_set_source",'手动').eq("id", row.id).update();
         }
     });

   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
 }


common.generate_settlement_cost=function ($,settlement_list,queryServiceA){
    logmsg("===生成的结算单列表为"+common.toJson(settlement_list))
    if (!common.isNullOrEmpty($)) {
      queryServiceA = $.queryService
    }
    //若无费用，则删除对应结算单
    var deleteSettlementId = common.arrayList();
    //汇总费用
    var allBsNoList = common.arrayList();
    //结算单列表循环
    settlement_list.forEach(function (settlement){
      allBsNoList.add(settlement.shipment_no);
        var settlement_cost_list=common.arrayList()
        var settlement_cost_ab_list=common.arrayList()
        if (settlement.complete_status != 'CLOSED') {
        //关闭状态不获取运单费用明细，仅获取异常
        var sp_cost_list=queryServiceA.select("tm_shipment_cost").eq("shipment_no", settlement.shipment_no).findAll();
        if(sp_cost_list.length){
          sp_cost_list.forEach(function (sp_cost){
            sp_cost.insert_date=common.now()
            sp_cost.update_date=null
            sp_cost.update_user=null
            sp_cost.settlement_id=settlement.id
            settlement_cost_list.add(sp_cost)
          })
        }
      }
        //查询异常费用里需要添加的费用
        var ab_fees_list=queryServiceA.select("tm_abnormal_event_cost_with_head").eq("ab__shipment_no",settlement.shipment_no).eq("ab__processing_stage","TRINA.SH_FIN_APPROVED").findAll()
        if(ab_fees_list.size()>0){
            //使用运单号查询到审批完成的费用支架添加到结算单上
            ab_fees_list.forEach(function (ab_cost_event){
                var ab_settlement_cost_map=common.hashMap()
                ab_settlement_cost_map.put("settlement_id",ab_cost_event.st__id)
                ab_settlement_cost_map.put("shipment_no",ab_cost_event.ab__shipment_no)
                ab_settlement_cost_map.put("execute_bu",ab_cost_event.ab__execute_bu)
                ab_settlement_cost_map.put("rate_item",ab_cost_event.rate_item)
                ab_settlement_cost_map.put("cost_classification",ab_cost_event.cost_classification)
                ab_settlement_cost_map.put("cost",ab_cost_event.money)
                ab_settlement_cost_map.put("currency",ab_cost_event.currency)
                ab_settlement_cost_map.put("cost_file",ab_cost_event.files)
                ab_settlement_cost_map.put("cost_remark",ab_cost_event.remark)
                // ab_settlement_cost_map.put("audit_status","TRINA.SH_FIN_NEW")
                // ab_settlement_cost_map.put("settlement_stage","TRINA.SER_AUDIT")
                ab_settlement_cost_map.put("abnormal_event_cost_id",ab_cost_event.id)
                ab_settlement_cost_map.put("pricing_method",ab_cost_event.pricing_method)
                ab_settlement_cost_map.put("purchase_approver_user_name",ab_cost_event.ab__purchase_approver_user_name)
                ab_settlement_cost_map.put("purchase_approver_name",ab_cost_event.ab__purchase_approver_name)
                ab_settlement_cost_map.put("purchase_approver_time",ab_cost_event.ab__purchase_approver_time)
                settlement_cost_ab_list.add(ab_settlement_cost_map)
            })
        }
        //否则运单号是按票计费并且可以用基础订单号查询到审批完成的费用,同样添加到费用明细
        if(settlement.is_rate_bs=='1'){
            ab_fees_list=queryServiceA.select("tm_abnormal_event_cost_with_head").isNull("ab__shipment_no").eq("ab__order_base_no",settlement.order_base_no).eq("ab__processing_stage","TRINA.SH_FIN_APPROVED").findAll()
            if(ab_fees_list.size()>0){
                ab_fees_list.forEach(function (ab_cost_event){
                  //判断是否为本段费用
                  var flag = true;
                  if (!common.isNullOrEmpty(ab_cost_event.ab__shipment_type)) {
                    if (ab_cost_event.ab__shipment_type=='3' || ab_cost_event.ab__shipment_type=='5' || ab_cost_event.ab__shipment_type=='6' || ab_cost_event.ab__shipment_type=='7') {
                      if(settlement.shipment_type=='3' || settlement.shipment_type=='5' || settlement.shipment_type=='6' || settlement.shipment_type=='7'){
                        flag = false;
                      }
                    }else {
                      if (ab_cost_event.ab__shipment_type==settlement.shipment_type) {
                        flag = false;
                      }
                    }
                  }

                  if (flag) {
                    if (!common.isNullOrEmpty(ab_cost_event.inco_term) && ab_cost_event.inco_term.indexOf("F")==0) {
                      if(ab_cost_event.shipment_type=='1' || ab_cost_event.shipment_type=='2'){
                        flag = false;
                      }
                    }else {
                      if(ab_cost_event.shipment_type=='1' || ab_cost_event.shipment_type=='3' || ab_cost_event.shipment_type=='5' || ab_cost_event.shipment_type=='6' || ab_cost_event.shipment_type=='7'){
                        flag = false;
                      }
                    }
                  }

                    var ab_settlement_cost_map=common.hashMap()
                    ab_settlement_cost_map.put("settlement_id",settlement.id)
                    ab_settlement_cost_map.put("shipment_no",settlement.shipment_no)
                    ab_settlement_cost_map.put("execute_bu",ab_cost_event.ab__execute_bu)
                    ab_settlement_cost_map.put("rate_item",ab_cost_event.rate_item)
                    ab_settlement_cost_map.put("cost_classification",ab_cost_event.cost_classification)
                    ab_settlement_cost_map.put("cost",ab_cost_event.money)
                    ab_settlement_cost_map.put("currency",ab_cost_event.currency)
                    ab_settlement_cost_map.put("cost_file",ab_cost_event.files)
                    ab_settlement_cost_map.put("cost_remark",ab_cost_event.remark)
                    // ab_settlement_cost_map.put("audit_status","TRINA.SH_FIN_NEW")
                    // ab_settlement_cost_map.put("settlement_stage","TRINA.SER_AUDIT")
                    ab_settlement_cost_map.put("abnormal_event_cost_id",ab_cost_event.id)
                    ab_settlement_cost_map.put("pricing_method",ab_cost_event.pricing_method)
                    // if(settlement.shipment_type=='1' || settlement.shipment_type=='3' || settlement.shipment_type=='5' || settlement.shipment_type=='6' || settlement.shipment_type=='7'){
                    if(!flag){
                        settlement_cost_ab_list.add(ab_settlement_cost_map)
                    }
                })
            }
        }
        logmsg("====要新增的结算单基础费用明细为"+common.toJson(settlement_cost_list))
        logmsg("====要新增的结算单异常费用明细为"+common.toJson(settlement_cost_ab_list))
        if (settlement_cost_list.length > 0 && settlement_cost_ab_list.length <= 0) {
          //有基础费用，无异常费用，则异常费用进后补、结算单不特殊处理
          queryServiceA.batchInsert("tm_settlement_cost",settlement_cost_list);
        }else if (settlement_cost_list.length <= 0 && settlement_cost_ab_list.length > 0) {
          //无基础费用，有异常费用，则异常费用不进后补、结算单需要判断节点
          queryServiceA.batchInsert("tm_settlement_cost",settlement_cost_ab_list);

          //判断状态
          var new_settlement_stage = "TRINA.FIN_AUDIT"
          var is_cms_match_wrong = '0';
          if (settlement.execute_bu == 'CMBU' && settlement.order_type.toString().indexOf("国际") >= 0) {
            var checkStageReturnMap = common.check_settlement_stage_for_log($, queryServiceA, settlement, null, null);
            var flag = checkStageReturnMap.flag;
            var isOutbondAcSetFlag = checkStageReturnMap.isOutbondAcSetFlag;
            logmsg("======isOutbondAcSetFlag==1==="+isOutbondAcSetFlag)
            var isCmbuOverseaFailShipmentNoList = checkStageReturnMap.isCmbuOverseaFailShipmentNoList;
            if (isOutbondAcSetFlag == 'YES') {
              is_cms_match_wrong = '1'
            }
            if (flag == false) {
              new_settlement_stage = "TRINA.LOG_AUDIT"
            }
            if (!common.isNullOrEmpty(isCmbuOverseaFailShipmentNoList) && isCmbuOverseaFailShipmentNoList.length > 0) {
              //有问题，则处理阶段为物流
              new_settlement_stage = "TRINA.LOG_AUDIT"
            }
          }else {
            //其他业务触发分摊
            var otherBuSettlementList = common.arrayList();
            otherBuSettlementList.add(settlement)
            common.shareTmSettlementCost($, otherBuSettlementList, queryServiceA)
          }
          if (new_settlement_stage == 'TRINA.FIN_AUDIT') {
            queryServiceA.createUpdate("tm_settlement")
              .eq("id", settlement.id)
              .set("settlement_stage", new_settlement_stage)
              .set("is_cms_match_wrong", is_cms_match_wrong)
              .set("pur_audit_user", settlement_cost_ab_list[0].purchase_approver_user_name)
              .set("pur_audit_date", settlement_cost_ab_list[0].purchase_approver_time)
              .update();
          }else {
            queryServiceA.createUpdate("tm_settlement")
              .eq("id", settlement.id)
              .set("settlement_stage", new_settlement_stage)
              .set("is_cms_match_wrong", is_cms_match_wrong)
              .update();
          }
        }else if (settlement_cost_list.length > 0 && settlement_cost_ab_list.length > 0) {
          //有基础费用，有异常费用，则异常费用进后补、结算单不特殊处理、后补费用需要判断节点
          for (var abi = 0; abi < settlement_cost_ab_list.length; abi++) {
            settlement_cost_ab_list[abi].put("is_hb", "1");
            settlement_cost_ab_list[abi].put("audit_status","TRINA.SH_FIN_NEW")
            settlement_cost_ab_list[abi].put("settlement_stage", "TRINA.FIN_AUDIT");
          }
          queryServiceA.batchInsert("tm_settlement_cost",settlement_cost_list);
          queryServiceA.batchInsert("tm_settlement_cost",settlement_cost_ab_list);

          //判断状态
          if (settlement.execute_bu == 'CMBU' && settlement.order_type.toString().indexOf("国际") >= 0) {
            var checkStageReturnMap = common.check_settlement_stage_for_log($, queryServiceA, settlement, null, settlement_cost_ab_list);
            var flag = checkStageReturnMap.flag;
            var isOutbondAcSetFlag = checkStageReturnMap.isOutbondAcSetFlag;
            logmsg("======isOutbondAcSetFlag==2==="+isOutbondAcSetFlag)
            var isCmbuOverseaFailShipmentCostIdList = checkStageReturnMap.isCmbuOverseaFailShipmentCostIdList;
            if (flag == false && (common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) || isCmbuOverseaFailShipmentCostIdList.length <= 0)) {
              for (var abi = 0; abi < settlement_cost_ab_list.length; abi++) {
                settlement_cost_ab_list[abi].put("settlement_stage", "TRINA.LOG_AUDIT");
                if (isOutbondAcSetFlag == 'YES') {
                  settlement_cost_ab_list[abi].put("is_cms_match_wrong", "1");
                }else {
                  settlement_cost_ab_list[abi].put("is_cms_match_wrong", "0");
                }
              }
              queryServiceA.batchUpdate("tm_settlement_cost", settlement_cost_ab_list, "settlement_stage", "is_cms_match_wrong")
            }else if (!common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) && isCmbuOverseaFailShipmentCostIdList.length > 0) {
              if (isOutbondAcSetFlag == 'YES') {
                queryServiceA.createUpdate("tm_settlement_cost")
                    .in("id", isCmbuOverseaFailShipmentCostIdList)
                    .set("settlement_stage", "TRINA.LOG_AUDIT")
                    .set("is_cms_match_wrong", "1")
                    .update();
              }else {
                queryServiceA.createUpdate("tm_settlement_cost")
                    .in("id", isCmbuOverseaFailShipmentCostIdList)
                    .set("settlement_stage", "TRINA.LOG_AUDIT")
                    .set("is_cms_match_wrong", "0")
                    .update();
              }
            }
          }else {
            //其他业务触发分摊
            var otherBuSettlementList = common.arrayList();
            otherBuSettlementList.add(settlement)
            common.shareTmSettlementCost($, otherBuSettlementList, queryServiceA)
          }
        }else {
          deleteSettlementId.add(settlement.id);
        }
    })

    //删除结算单
    if (deleteSettlementId.length > 0) {
      queryServiceA.delete("tm_settlement").in("id",deleteSettlementId).execute();
    }

    //费用汇总
    if (allBsNoList.length > 0) {
      var map = common.calculateTotalCost($,allBsNoList,'shipment',queryServiceA);
      for (var key1 in map) {
        logmsg("=========key1=======" + key1);
        var exchange_rate_map = map.get(key1).exchange_rate_map
        var currency = map.get(key1).currency
        var total_actual_cost = map.get(key1).total_actual_cost
        var total_base_cost = map.get(key1).total_base_cost
        var total_extra_cost = map.get(key1).total_extra_cost
        var total_adjustment_cost = map.get(key1).total_adjustment_cost
        var total_abnormal_cost = map.get(key1).total_abnormal_cost
        queryServiceA.createUpdate("tm_shipment")
            .eq("shipment_no",key1)
            .set("total_actual_cost",total_base_cost)
            .set("total_base_cost",total_base_cost)
            .update();
        queryServiceA.createUpdate("tm_settlement")
            .eq("shipment_no",key1)
            .set("currency",currency)
            .set("total_actual_cost",total_actual_cost)
            .set("total_base_cost",total_base_cost)
            .set("total_extra_cost",total_extra_cost)
            .set("total_adjustment_cost",total_adjustment_cost)
            .set("total_abnormal_cost",total_abnormal_cost)
            .update();
        for (var key2 in exchange_rate_map) {
          logmsg("=========key2=======" + key2);
          queryServiceA.createUpdate("tm_shipment_cost")
              .eq("shipment_no",key1)
              .eq("currency",key2)
              .set("exchange_rate",exchange_rate_map.get(key2))
              .update();
          queryServiceA.createUpdate("tm_settlement_cost")
              .eq("shipment_no",key1)
              .eq("currency",key2)
              .set("exchange_rate",exchange_rate_map.get(key2))
              .update();
        }
      }
    }
}

//判断结算单、后补是否跳过物流审批
common.check_settlement_stage_for_log=function ($, queryServiceA, settlementData, bsLineList, settlementCostList) {
  if (!common.isNullOrEmpty($)) {
    queryServiceA = $.queryService
  }
  var returnMap = common.hashMap();
  //1、判断BU，CMBU国际业务才进行下列判断，其他直接返回结果
  var execute_bu = settlementData.execute_bu;
  var order_type = settlementData.order_type;
  var shipment_no = settlementData.shipment_no;
  if (execute_bu != 'CMBU' && execute_bu != 'MMBU') {
    returnMap.put("flag", false);
    logmsg("===========returnMap===1====" + returnMap);
    return returnMap;//TBU/ESBU不跳过
  }else if (order_type.toString().indexOf('国际') < 0 || execute_bu != 'CMBU') {
    returnMap.put("flag", true);
    logmsg("===========returnMap===2====" + returnMap);
    return returnMap;//非CMBU国际业务、跳过物流
  }else {
    //2、判断运单明细的出口工厂和账套是否一致，不一致返回不跳过---仅拖车段
    var isOutbondAcSetFlag = true;
    if (settlementData.shipment_type == '2') {
      if (common.isNullOrEmpty(bsLineList) || bsLineList.length <= 0) {
        bsLineList = queryServiceA.select("tm_shipment_line").eq("shipment_no", shipment_no).ne("scp_deleted", "Y").findAll();
      }
      var cmsTmsAcSetMatchList = queryServiceA.select("md_base_data").isNull("is_active").isNotNull("sou1").isNotNull("des").eq("query_type", "CMS_TMS_AC_SET_MATCH").eq("execute_bu",execute_bu).findAll();
      var cmsTmsAcSetMatchMap = common.hashMap();
      if (cmsTmsAcSetMatchList.length > 0) {
        for (var i = 0; i < cmsTmsAcSetMatchList.length; i++) {
          var matchKey = cmsTmsAcSetMatchList[i].sou1 + '_' + cmsTmsAcSetMatchList[i].des;
          cmsTmsAcSetMatchMap.put(matchKey, 1);
        }
      }
      for (var i = 0; i < bsLineList.length; i++) {
        var matchKey1 = bsLineList[i].out_bond_ac_set + '_' + bsLineList[i].ac_set;
        if (common.isNullOrEmpty(cmsTmsAcSetMatchMap.get(matchKey1))) {
          isOutbondAcSetFlag = false;
          returnMap.put("isOutbondAcSetFlag", "YES");
          break;
        }
        // if (common.isNullOrEmpty(bsLineList[i].out_bond_ac_set) || bsLineList[i].out_bond_ac_set != bsLineList[i].ac_set) {
          //   isOutbondAcSetFlag = false;
          //   break;
          // }
      }
    }
    //3、判断是否可分摊，不可分摊返回否
    if (!common.isNullOrEmpty(settlementCostList) && settlementCostList.length > 0) {
      //有费用明细用费用明细分摊
      var isCmbuOverseaFailShipmentCostIdList = common.shareTmSettlementCostForLine($, settlementCostList, queryServiceA)
      if (!common.isNullOrEmpty(isCmbuOverseaFailShipmentCostIdList) && isCmbuOverseaFailShipmentCostIdList.length > 0) {
        //有结果返回结果
        returnMap.put("flag", false);
        returnMap.put("isCmbuOverseaFailShipmentCostIdList", isCmbuOverseaFailShipmentCostIdList);
        logmsg("===========returnMap====4===" + returnMap);
        return returnMap;
      }else {
        //无结果返回标识
        if (isOutbondAcSetFlag) {
          returnMap.put("flag", true);
          logmsg("===========returnMap===5===1=" + returnMap);
        }else {
          returnMap.put("flag", false);
          logmsg("===========returnMap===5===2=" + returnMap);
        }
        return returnMap;
      }
    }else {
      //无费用明细用结算单头分摊
      var list = common.arrayList();
      list.add(settlementData)
      var isCmbuOverseaFailShipmentNoList = common.shareTmSettlementCost($, list, queryServiceA)
      if (!common.isNullOrEmpty(isCmbuOverseaFailShipmentNoList) && isCmbuOverseaFailShipmentNoList.length > 0) {
        //有结果返回结果
        returnMap.put("flag", false);
        returnMap.put("isCmbuOverseaFailShipmentNoList", isCmbuOverseaFailShipmentNoList);
        logmsg("===========returnMap===6====" + returnMap);
        return returnMap;
      }else {
        //无结果返回标识
        if (isOutbondAcSetFlag) {
          returnMap.put("flag", true);
          logmsg("===========returnMap===7===1=" + returnMap);
        }else {
          returnMap.put("flag", false);
          logmsg("===========returnMap===7===2=" + returnMap);
        }
        return returnMap;
      }
    }
  }
}

//支架运单-项目经理确认
actions.project_manager_confirm = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipment_gid_list=common.arrayList()
    var confirm = '项目经理确认';
    logmsg("====rows为"+common.toJson(rows))
    var base_manage_list=$.queryService.select("md_base_data").eq("query_type","BUSINESS_TYPE_TO_PROJECT_MANAGER_CONFIRM").findAll("des")
    rows.forEach(function (row) {
        shipment_gid_list.add(row.id)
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
    //调用计费
    try {
        // actions.tm_shipment_rebms2($,namespace, request, response);
        common.tm_shipment_billing2($,rows)
    } catch (e) {
        logmsg("====调用重新计费，自动计费："+e)
    }

    //都更新为确认状态
    $.queryService.createUpdate("tm_shipment").in("id", shipment_gid_list)
        .set("opr_confirm_status", "BS_CONFIRMED")
        .set("opr_confirm_user", $.userName)
        .set("opr_confirm_time", common.now())
        .update()
    //判断是否要生成结算单
    common.tm_generate_settlement($,"TBU",shipment_gid_list,base_manage_list,null)
     //返回信息
     response.code = "none";
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}


//修改项目经理
actions.change_project_manager = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====aux为"+common.toJson(aux))

    var project_manager = aux.project_manager;//项目经理
    var project_manager_value = aux.project_manager_value;

    var bsGidList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        bsGidList.add(rows[i].id);
    }
    $.queryService.createUpdate("tm_shipment").in("id",bsGidList).set("project_manager",project_manager_value).update();
    $.queryService.createUpdate("tm_settlement").in("id",bsGidList).set("project_manager",project_manager_value).update();

     //返回信息
     response.code = "none";
     response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
}

//运单-运单删除(目前仅承运商调度使用)查询是否存在异常信息
actions.delete_shipment_pallet_event = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipmentIdList=common.arrayList()
    var eventShipment = new java.util.HashSet();//所有运单号
    var eventList=common.arrayList();//异常头id
    var header = common.hashMap();//头
    var shipment_truck = common.arrayList();
    var isEvent=false;
    var isTruck=false;
    rows.forEach(function (row) {
       shipmentIdList.add(row.shipment_no)
    })

    var shipments=$.queryService.select("tm_shipment").in("shipment_no",shipmentIdList).findAll();
    shipments.forEach(function (shipment) {
         //根据运单号查询异常信息
         var abnormalS=$.queryService.select("tm_abnormal_event").eq("shipment_no",shipment.shipment_no).findAll();
         abnormalS.forEach(function (aux) {
            eventShipment.add(aux.shipment_no);
            eventList.add(aux.id)
         })
         if (shipment.order_type.indexOf('国内')>=0 && !common.isNullOrEmpty(shipment.truck_no)) {
          shipment_truck.add(shipment.shipment_no);
        }
    })
    logger.info("eventShipment==="+eventShipment)
    //判断是否存在异常
    if(eventShipment.size()>0){
        isEvent=true;
        header.shipment_list=eventShipment;
    }
    if (shipment_truck.length > 0) {
      isTruck=true;
      header.shipment_truck=shipment_truck;
    }
    logger.info("isEvent==="+isEvent)
    header.is_event=isEvent;
    header.is_truck=isTruck;
    header.event_list=eventList;
  //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "deleteEvent2",
        value: header
    };
}

//运单-运单删除(目前仅承运商调度使用)
actions.tm_delete_shipment = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var shipment_id_list=common.arrayList()
    var orderReleaseIdList = common.arrayList();
    var delete_shipment_list=common.arrayList()
    var aux = request.body.aux;

    var deleteTbuInlandMeandateList = common.arrayList();//TBU删除委托书发送记录list
    var deleteCmbuMmbuInlandMeandateList = common.arrayList();//CmbuMmbu删除委托书发送记录list
    var deleteEsbuInlandMeandateList = common.arrayList();//ESBU删除委托书发送记录list
    var truck_shipment_id_list=common.arrayList()
    rows.forEach(function (shipment) {
        if(shipment.push_wms_flag!="0"  && shipment.execute_bu=='CMBU'){
            shipment.put("push_wms_flag","2")
            delete_shipment_list.add(shipment)
        }
        if(shipment.send_zc_email=='1'){
            truck_shipment_id_list.add(shipment.id)
        }
        shipment_id_list.add(shipment.id)
        orderReleaseIdList.add(shipment.order_release_id)
        if (shipment.confirm_status=='CONFIRMED'){
            //throw "运单["+shipment.shipment_xid+"]已确认,不能退回"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.confirmed", [shipment.shipment_no], "默认内容");
        }else if (shipment.order_type=="国内支架" && !_isNullOrEmpty(shipment.send_email_date)) {
            //throw "运单["+shipment.shipment_xid+"]已发送委托书，不能退回"
            throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.have_wts", [shipment.shipment_no], "默认内容");
        }

        if (shipment.order_type.indexOf("国内")>=0 && !common.isNullOrEmpty(shipment.send_email_date)) {
          if (shipment.execute_bu == 'TBU') {
            deleteTbuInlandMeandateList.add(shipment);
          }else if (shipment.execute_bu == 'CMBU' || shipment.execute_bu == 'MMBU') {
            deleteCmbuMmbuInlandMeandateList.add(shipment);
          }else if (shipment.execute_bu == 'ESBU') {
            deleteEsbuInlandMeandateList.add(shipment);
          }
        }
    })
    //删除节点明细
    $.queryService.delete("tm_shipment_event").in("shipment_id",shipment_id_list).execute();
    //删除运单
    if(delete_shipment_list.size()>0){
        try {
            logmsg("====取消调度装车计划接口参数为"+common.toJson(delete_shipment_list))
            common.tm_resolve_loading_plan_result($, delete_shipment_list)
        } catch (e) {
            logmsg("====取消调度装车计划接口报错为"+e)
        }
    }

    //删除委托书发送记录
    if (deleteTbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteTbuInlandMeandateList;
      try {
        actions.deleteTmTbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmTbuInlandMeandate================e============2================" + e)
      }
    }
    if (deleteCmbuMmbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteCmbuMmbuInlandMeandateList;
      try {
        actions.deleteTmCmbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmCmbuInlandMeandate================e============2================" + e)
      }
    }
    if (deleteEsbuInlandMeandateList.length > 0) {
      var request1 = request;
      request1.body.selectedRows = deleteEsbuInlandMeandateList;
      try {
        actions.deleteTmCmbuInlandMeandate($,namespace, request1, response);
      } catch (e) {
        logmsg("deleteTmCmbuInlandMeandate====esbu============e============2================" + e)
      }
    }

      //===删除异常反馈信息===
   if(!common.isNullOrEmpty(aux) && !common.isNullOrEmpty(aux.event_list) && aux.event_list.length>0){
        logger.info("aux==="+aux.event_list.length)
        //删除头和明细
        $.queryService.delete("tm_abnormal_event").in("id",aux.event_list).execute()
        $.queryService.delete("tm_abnormal_event_cost").in("abnormal_event_id",aux.event_list).execute()
    }
    if(truck_shipment_id_list.size()>0){
        //查询运单信息
        var truck_shipment_list=$.queryService.select("tm_shipment_query").in("id",truck_shipment_id_list).findAll()
        var truck_map = truck_shipment_list.stream().collect(Collectors.groupingBy(function (row) {
            return row.source_location_id==null?"":row.source_location_id
        }));
        truck_map.forEach(function (key,list){
            //按照起始地分组发送邮箱
            common.sp_send_email_to_source_location($,list,"取消")
        })
    }

    $.queryService.delete("tm_shipment").in("id",shipment_id_list).execute();
    //添加删除运单明细
    $.queryService.delete("tm_shipment_line").in("shipment_id",shipment_id_list).execute();
    //更新订单状态为取消调度
    if (orderReleaseIdList.length > 0) {
      var shipment_list=$.queryService.select("tm_shipment").in("order_release_id",orderReleaseIdList).findAll("id", "order_release_id")
      if(shipment_list.length<=0){
        $.queryService.createUpdate("tm_order_release").in("id", orderReleaseIdList).set("dispatch_status", "OR_PLANNED_CANCEL").update()
      }else {
        for (var i = 0; i < orderReleaseIdList.length; i++) {
          for (var j = 0; j < shipment_list.length; j++) {
            if (shipment_list[j].order_release_id == orderReleaseIdList[i]) {
              orderReleaseIdList.remove(i)
              i--;
              break;
            }
          }
        }
        if (orderReleaseIdList.length > 0) {
          $.queryService.createUpdate("tm_order_release").in("id", orderReleaseIdList).set("dispatch_status", "OR_PLANNED_CANCEL").update()
        }
      }
    }
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_delete_shipment.success")
}

//运单-录入计费重量体积
actions.tm_update_billing_weight_volume = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))
    if(common.isNullOrEmpty(aux.billing_weight)){
        throw '计费重量不能为空'
    }else if(common.isNullOrEmpty(aux.billing_volume)){
        throw '计费体积不能为空'
    }
    if(isNaN(aux.billing_weight) || isNaN(aux.billing_volume)){
        throw '计费重量体积必须为数字';
    }
    var shipment_id_list = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
        shipment_id_list.add(rows[i].id);
    }
    $.queryService.createUpdate("tm_shipment").in("id",shipment_id_list)
        .set("billing_weight",aux.billing_weight)
        .set("billing_volume",aux.billing_volume)
        .update()
}


//运单-录入计费重量体积
actions.tm_update_billing_weight_volume_after = function($,namespace, request, response) {
  var rows = request.body.selectedRows;
  var shipment_id_list = common.arrayList();
  for (var i = 0; i < rows.length; i++) {
    shipment_id_list.add(rows[i].id)
  }
  if (shipment_id_list.length > 0) {
    var shipmentList = $.queryService.select("tm_shipment").in("id", shipment_id_list).findAll();
    try {
      // actions.tm_shipment_rebms2($,namespace, request, response);
      common.tm_shipment_billing2($,shipmentList)
    } catch (e) {
      logmsg("====录入计费重量体积调用重新计费，自动计费："+e)
    }
  }
  response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_fob_change_carrier.success");
}

//新增车辆和司机信息
common.creat_driver_vehicle=function ($, line, shipmentList) {
    var truckList =common.arrayList();
    var driverList =common.arrayList();
    for (var i = 0; i < shipmentList.length; i++) {
       var shipment = shipmentList[i];
         //查询车辆信息是否存在
        var truckCount = $.queryService.select("md_vehicle_query").eq("code",line.truck_no).eq("party_name",shipment.carrier).count();
            if(truckCount==0){
                truckCount = $.queryService.select("md_all_vehicle_query").eq("code",line.truck_no).eq("party_name",shipment.carrier).count();
                if(truckCount==0){
                    var truckMap = common.hashMap();
                    truckMap.put("code",line.truck_no);//车牌
                    truckMap.put("name",line.truck_no);
                    truckMap.put("party_id",shipment.carrier_id);
                    truckMap.put("party_name",shipment.carrier);
                    truckMap.put("cmbu","1");
                    truckMap.put("tbu","1");
                    truckMap.put("mmbu","1");
                    truckMap.put("esbu","1");
                    truckMap.put("is_active","1");
                    truckMap.put("data_source","TMS");
                    truckList.add(truckMap)
                }else{
                    throw line.truck_no+'已失效或拉入黑名单,请检查'
                }

            }

        var driverCount = $.queryService.select("md_driver_query").eq("tel",line.driver_tel).eq("party_name",shipment.carrier).count();
        if(driverCount==0){
            driverCount = $.queryService.select("md_all_driver_query").eq("tel",line.driver_tel).eq("party_name",shipment.carrier).count();
            if(driverCount==0){
                var driverMap = common.hashMap();
                driverMap.put("name",line.driver_name);//司机名称
                driverMap.put("party_id",shipment.carrier_id);
                driverMap.put("party_name",shipment.carrier);
                driverMap.put("tel",line.driver_tel);//车牌
                driverMap.put("cmbu","1");
                driverMap.put("tbu","1");
                driverMap.put("mmbu","1");
                driverMap.put("esbu","1");
                driverMap.put("type","driver");
                driverMap.put("is_active","1");//
                driverMap.put("data_source","TMS");
                driverList.add(driverMap);
            }else{
                throw line.driver_name+'已失效或拉入黑名单,请检查'
            }

        }

    }
    logger.info("truckList==="+truckList.size())
   if(truckList.size()>0){
     $.queryService.batchInsert('md_facility', truckList);//车辆
    }
    if(driverList.size()>0){
        $.queryService.batchInsert('md_player', driverList);//司机
    }
}
//运单-获取交易路径
actions.tm_get_sales_path = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var task = $.newTaskContext('spl_match_ac_set_task')
    var args=[]
    args[0]=rows
    $.task(task, args)
    response.message = "执行成功"
}
//运单-运单取消确认
actions.tm_shipment_confirm_cancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var execute_bu=rows[0].execute_bu
    //判断执行bu
    var shipment_id_list=common.arrayList()
    var shipment_no_list=common.arrayList()
    var shipmentZjIdList = common.arrayList();
    rows.forEach(function (row) {
        shipment_id_list.add(row.id)
        shipment_no_list.add(row.shipment_no)
        if(row.execute_bu=='TBU'){
            shipmentZjIdList.add(row.id);
        }
    })
    var settlement_id_list=common.arrayList()
    var settlement_list=$.queryService.select("tm_settlement").in("shipment_no",shipment_no_list).findAll()
    if (settlement_list.length > 0) {
     settlement_list.forEach(function (settlement){
       //处理阶段不等于承运商，就不能删除。
       if(settlement.settlement_stage && settlement.settlement_stage!='TRINA.SER_AUDIT'){
         throw settlement.shipment_no+'已经审核,不能取消确认'
       }
       settlement_id_list.add(settlement.id)
     })
    }
    $.queryService.createUpdate("tm_shipment").in("id", shipment_id_list)
        .set("confirm_status", "CANCEL")
        .set("log_confirm_status", "CANCEL")
        .set("complete_status", "NEW")
        .set("log_confirm_user", null)
        .set("log_confirm_time", null)
        .update()
    //取消运单确认时，更回单状态，只限制支架 hss20250506
    if(shipmentZjIdList.size()>0){
        var pod_list=$.queryService.select("tm_lw_pod").in("shipment_id",shipmentZjIdList).findAll("id")
        if(pod_list.size()>0){
            var pod_id_list=common.arrayList()
            pod_list.forEach(function (item){
                pod_id_list.add(item.id)
            })
            $.queryService.createUpdate("tm_lw_pod")
                .in("id",pod_id_list)
                .set("confirm_status","CANCEL")
                .update();
        }
    }

    if (settlement_id_list.length > 0) {
      $.queryService.delete("tm_settlement").in("id",settlement_id_list).execute()
      $.queryService.delete("tm_settlement_cost").in("settlement_id",settlement_id_list).execute()
      $.queryService.delete("tm_settlement_cost_share").in("settlement_id",settlement_id_list).execute()
    }
    response.message=$.getProject().getMessageSourceAccessor().getMessage("response.tm_shipment_confirm.cancel_success");
}

//组件国际运单-批量更新
actions.tm_batch_update_etd_and_remark = function($,namespace, request, response) {
    var aux = request.body.aux;
    var rows = request.body.selectedRows;
    var sp_id_list=common.arrayList()
    var checkXlaneDate = common.hashMap();//处理国内业务时效，计算预计到达日期
    rows.forEach(function (row) {
        if(!common.isNullOrEmpty(aux.pi_no)) {
            row.put("pi_no",aux.pi_no)
        }
        if(!common.isNullOrEmpty(aux.customer_name)) {
            row.put("customer_name",aux.customer_name)
        }
        if(!common.isNullOrEmpty(aux.local_etd)) {
            row.put("local_etd",aux.local_etd)
        }
        if(!common.isNullOrEmpty(aux.warehouse_remark)) {
            row.put("warehouse_remark",aux.warehouse_remark)
        }
        if(!common.isNullOrEmpty(aux.term_location_text)) {
            row.put("term_location_text",aux.term_location_text)
        }
        if(!common.isNullOrEmpty(aux.s_vsl_voy)) {
            row.put("s_vsl_voy",aux.s_vsl_voy)
        }
        if(!common.isNullOrEmpty(aux.transit_port_name)) {
            row.put("transit_port_name",aux.transit_port_name)
        }
        if(!common.isNullOrEmpty(aux.transit_port_id)) {
            row.put("transit_port_id",aux.transit_port_id)
        }
        if(!common.isNullOrEmpty(aux.pallets)) {
            row.put("pallets",aux.pallets)
        }
        if(!common.isNullOrEmpty(aux.qty)) {
            row.put("qty",aux.qty)
        }
        if(!common.isNullOrEmpty(aux.power)) {
            row.put("power",aux.power)
        }
        if(!common.isNullOrEmpty(aux.early_pickup_date)) {
            row.put("early_pickup_date",aux.early_pickup_date)
            if (row.order_type.indexOf("国内")>=0 && (row.execute_bu == 'CMBU' || row.execute_bu == 'MMBU')) {
              var valid_days = common.isNullOrEmpty(row.equipment) ? 5 : (row.equipment.toString().indexOf('公铁')>=0 ? 15 : 5);
              var valid_source_location_city = common.isNullOrEmpty(row.source_location_city) ? row.sour__city : row.source_location_city;
              var valid_dest_location_city = common.isNullOrEmpty(row.dest_location_city) ? row.dest__city : row.dest_location_city;
              if (!common.isNullOrEmpty(valid_source_location_city) && !common.isNullOrEmpty(valid_dest_location_city)) {
                var checkXlaneStr = valid_source_location_city + '_' + valid_dest_location_city
                if (!checkXlaneDate[checkXlaneStr]) {
                  var checkXlaneDateList = $.queryService.select("md_x_lane").eq("source_location_city", valid_source_location_city).eq("dest_location_city", valid_dest_location_city).findAll();
                  if (checkXlaneDateList.length > 0) {
                    for (var i = 0; i < checkXlaneDateList.length; i++) {
                      if (checkXlaneDateList[i].is_active == '1') {
                        checkXlaneDate.put(checkXlaneStr, checkXlaneDateList[i].valid_days)
                        break;
                      }
                    }
                  }
                }
                valid_days = !checkXlaneDate[checkXlaneStr] ? valid_days : (common.isNullOrEmpty(row.equipment) ? checkXlaneDate[checkXlaneStr] : (row.equipment.toString().indexOf('公铁')>=0 ? 10+parseInt(checkXlaneDate[checkXlaneStr]) : checkXlaneDate[checkXlaneStr]))
                logmsg("==========valid_days===" + valid_days);
                logmsg("==========checkXlaneDate[checkXlaneStr]===" + checkXlaneDate[checkXlaneStr]);
              }
              row.local_eta = common.getNewDayToDayStrForInsert(new Date(new Date(row.early_pickup_date).getTime() + valid_days*1000*24*60*60))
            }
        }
        if(!common.isNullOrEmpty(aux.combined_current_grading)) {
            row.put("combined_current_grading",aux.combined_current_grading)
        }
        if(!common.isNullOrEmpty(aux.cost_center)) {
            row.put("cost_center",aux.cost_center)
        }
        if(!common.isNullOrEmpty(aux.import_license_number)) {
            row.put("import_license_number",aux.import_license_number)
        }
        if(!common.isNullOrEmpty(aux.consignee_name)) {
            row.put("consignee_name",aux.consignee_name)
        }
        //sp_id_list.add(row.id);
        $.queryService.update("tm_shipment",row);
    })
   /* var update=$.queryService.createUpdate("tm_shipment").in("id", sp_id_list)
    if(!common.isNullOrEmpty(aux.local_etd)) {
        update.set("local_etd",aux.local_etd)
    }
    if(!common.isNullOrEmpty(aux.warehouse_remark)) {
        update.set("warehouse_remark",aux.warehouse_remark)
    }
    if(!common.isNullOrEmpty(aux.term_location_text)) {
        update.set("term_location_text",aux.term_location_text)
    }
    if(!common.isNullOrEmpty(aux.s_vsl_voy)) {
        update.set("s_vsl_voy",aux.s_vsl_voy)
    }
    if(!common.isNullOrEmpty(aux.transit_port_name)) {
        update.set("transit_port_name",aux.transit_port_name)
    }
    if(!common.isNullOrEmpty(aux.transit_port_id)) {
        update.set("transit_port_id",aux.transit_port_id)
    }
    if(!common.isNullOrEmpty(aux.pallets)) {
        update.set("pallets",aux.pallets)
    }
    if(!common.isNullOrEmpty(aux.qty)) {
        update.set("qty",aux.qty)
    }
    if(!common.isNullOrEmpty(aux.power)) {
        update.set("power",aux.power)
    }
    if(!common.isNullOrEmpty(aux.early_pickup_date)) {
        update.set("early_pickup_date",aux.early_pickup_date)
    }
    if(!common.isNullOrEmpty(aux.combined_current_grading)) {
        update.set("combined_current_grading",aux.combined_current_grading)
    }
    if(!common.isNullOrEmpty(aux.cost_center)) {
        update.set("cost_center",aux.cost_center)
    }
    if(!common.isNullOrEmpty(aux.import_license_number)) {
        update.set("import_license_number",aux.import_license_number)
    }
    if(!common.isNullOrEmpty(aux.consignee_name)) {
        update.set("consignee_name",aux.consignee_name)
    }
    update.update()
 */
    response.code = "none";
    response.message = "更新成功";
}
//校验是否要新增或更新回单信息
common.check_pod_status=function ($,rows,execute_bu){
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.bl_no==null?"":row.bl_no
    }));
    map.forEach(function (key,list){
       var pod_list= $.queryService.select("tm_lw_pod").eq("pod_no",key).findAll()
       if(pod_list.size==0){
           //新增一条回单数据
           var lw_pod_t = common.hashMap();
           lw_pod_t.put("pod_no", key);
           lw_pod_t.put("pod_type", "2");
           lw_pod_t.put("servprov_name", list[0].carrier);
           lw_pod_t.put("carrier_id", list[0].carrier_id);
           lw_pod_t.put("source_location_name", list[0].source_location_name);
           lw_pod_t.put("dest_location_name", list[0].dest_location_name);
           lw_pod_t.put("execute_bu", execute_bu);
           $.queryService.insert("tm_lw_pod", lw_pod_t);
       }else{
           //更新回单数据
           $.queryService.createUpdate("tm_lw_pod")
               .set("servprov_name", list[0].carrier)
               .set("carrier_id", list[0].carrier_id)
               .set("source_location_name", list[0].source_location_name)
               .set("dest_location_name", list[0].dest_location_name)
               .eq("pod_no", key).update();
       }
    })
}
//更新对应欧洲订单的字段信息
common.update_in_or_param=function ($,shipment_id_list,key,value,value2){
    var compare_map=common.hashMap()
    compare_map.put("m_etd","etd")
    compare_map.put("m_atd","atd")
    compare_map.put("m_eta","eta")
    compare_map.put("m_ata","ata")
    compare_map.put("bl_eta","bl_eta")
    var in_order_no_item_list=$.queryService.select("tm_shipment").in("id",shipment_id_list).findAll("in_order_no")
    var in_order_no_list=common.arrayList()
    if(in_order_no_item_list.size()>0){
        in_order_no_item_list.forEach(function (in_order){
            if(!common.isNullOrEmpty(in_order.in_order_no)){
                in_order_no_list.add(in_order.in_order_no)
            }
        })
    }
    if(in_order_no_list.size()>0){
        //更新对应in_order的字段
        if(key=='bl_eta'){
            $.queryService.createUpdate("in_order").in("order_no",in_order_no_list).set(compare_map.get(key),value).set("bl_port_of_destination",value2).update()
        }else{
            $.queryService.createUpdate("in_order").in("order_no",in_order_no_list).set(compare_map.get(key),value).update()
        }
    }
}
//运单-维护货单编号
actions.tm_update_pod_no = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    logmsg("====rows为"+common.toJson(rows))
    logmsg("====aux为"+common.toJson(aux))
    if(common.isNullOrEmpty(aux.pod_no) && rows[0].execute_bu=='CMBU'){
        throw '货单编号不能为空'
    }
    var pods=$.queryService.select("tm_lw_pod").eq("pod_no",aux.pod_no).findAll("id")
    if(pods.size()>0){
        throw "已存在编号为["+aux.pod_no+"]的回单,不能重复录入"
    }
    common.generate_lw_pod($,rows,aux.pod_no)
    response.message='添加成功'
}


//国内支架生成回单
actions.hand_create_pod = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    rows.forEach(function (row){
        var pods=$.queryService.select("tm_lw_pod").eq("shipment_no",row.shipment_no).findAll("id");
        if(pods.size()>0){
            throw row.shipment_no+"已经生成回单,不能重复生成"
        }
    })
    //调用生成回单方法
    common.generate_lw_pod($, rows, null);
    response.message='操作成功'
}

//运单-退回到订单时候查询是否存在异常信息
actions.isMergeForBackToSp = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_id_list=common.arrayList()
    var eventShipment = new java.util.HashSet();//所有运单号
    var eventList=common.arrayList();//异常头id
    var header = common.hashMap();//头
    var shipment_truck = common.arrayList();
    var isEvent=false;
    var isTruck=false;
    rows.forEach(function (row) {
        if(!common.isNullOrEmpty(row.order_release_id)){
            order_release_id_list.add(row.order_release_id)
        }
        if (row.order_type.indexOf('国内')>=0 && !common.isNullOrEmpty(row.truck_no)) {
          shipment_truck.add(row.shipment_no);
        }
    })
    if (order_release_id_list.length<=0){
        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_back_to_order_release.no_order_release");
    }
    var shipments=$.queryService.select("tm_shipment").in("order_release_id",order_release_id_list).findAll();
    shipments.forEach(function (shipment) {
         //根据运单号查询异常信息
         var abnormalS=$.queryService.select("tm_abnormal_event").eq("shipment_no",shipment.shipment_no).findAll();
         abnormalS.forEach(function (aux) {
            eventShipment.add(aux.shipment_no);
            eventList.add(aux.id)
         })

    })
    logger.info("eventShipment==="+eventShipment)
    //判断是否存在异常
    if(eventShipment.size()>0){
        isEvent=true;
        header.shipment_list=eventShipment;
    }
    if (shipment_truck.length > 0) {
      isTruck=true;
      header.shipment_truck=shipment_truck;
    }
    logger.info("isEvent==="+isEvent)
    header.is_event=isEvent;
    header.is_truck=isTruck;
    header.event_list=eventList;
  //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "deleteEvent",
        value: header
    };
}

//运单-退回到订单
actions.back_to_sp = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var bsNoList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      bsNoList.add(rows[i].shipment_no)
      if ((rows[i].execute_bu == 'CMBU' || rows[i].execute_bu == 'MMBU') && rows[i].dispatch_type!='carrier' && rows[i].order_type.indexOf('国内') >= 0) {
      }else {
        throw rows[i].shipment_no+':非CMBU/MMBU国内业务不可使用一键退回功能'
      }
    }

    if (bsNoList.length > 0) {
      var loadBoxDataCheckList = $.queryService.select("tm_shipment_loadbox").in("shipment_no", bsNoList).findAll("shipment_no");
      var bsNoSet = new java.util.HashSet()
      if (loadBoxDataCheckList.length > 0) {
        for (var i = 0; i < loadBoxDataCheckList.length; i++) {
          bsNoSet.add(loadBoxDataCheckList[i].shipment_no)
        }
        if (bsNoSet.size() > 0) {
          var loadBoxDataBsNoList = common.arrayList();
          bsNoSet.forEach(function (set) {
            loadBoxDataBsNoList.add(set);
          })
          throw loadBoxDataBsNoList+'已有出库结果，不能一键退回'
        }
      }
    }

    //调用运单退回功能
    try {
      actions.tm_back_to_order_release($,namespace, request, response);
    } catch (e) {
      logmsg("back_to_sp================e============1================" + e)
    }
    //获取数据订单数据、调用订单删除功能
    var orderReleaseIdList = common.arrayList();
    for (var i = 0; i < rows.length; i++) {
      orderReleaseIdList.add(rows[i].order_release_id);
    }
    var orderReleaseData = $.queryService.select("tm_order_release").in("id", orderReleaseIdList).findAll();
    var request1 = request;
    request1.body.selectedRows = orderReleaseData;
    try {
      actions.order_release_delete($,namespace, request1, response);
    } catch (e) {
      logmsg("back_to_sp================e============2================" + e)
    }
}
//运单-获取仓库信息
actions.tm_get_warehouse_info_for_spl = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var order_release_list=common.arrayList()
    rows.forEach(function (row){
        order_release_list.add(row.order_release_id)
    })
    var shipment_id_list=common.arrayList()
    if(order_release_list.size()>0){
        var sp_list=$.queryService.select("tm_shipment").in("order_release_id",order_release_list).findAll("id")
        sp_list.forEach(function (sp){
            shipment_id_list.add(sp.id)
        })
    }
    if(shipment_id_list.size()>0){
        var line_list=$.queryService.select("tm_shipment_line_query").in("shipment_id",shipment_id_list).findAll("shipping_advice_line_no","lot_no","id","scp_deleted","version","shipment_line_no")
        var push_list=common.arrayList()
        var lot_no_set = new java.util.HashSet()
        line_list.forEach(function (line) {
            if(common.isNullOrEmpty(line.lot_no)){
                throw line.shipment_line_no+'的柜号为空,请检查'
            }else{
                //line.put("pBatch",line.lot_no.replaceAll("[‘’]", ""))
                lot_no_set.add(line.lot_no)
            }
        })
        lot_no_set.forEach(function (lot_no){
            var map=common.hashMap()
            map.put("pBatch",lot_no.replaceAll("[‘’]", ""))
            push_list.add(map)
        })
        //调用柜号获取仓库信息接口
        var adapterProtocolService = $.applicationContext.getBean("AdapterProtocolService");
        var result=adapterProtocolService.outputs(null,"get_warehouse_info_by_lot", push_list);
        var datas =JSON.parse(result).data
        logmsg("=====仓库信息接口返回数据为"+result)
        var interface_log_map = common.hashMap();
        try {
            datas.forEach(function (data) {
                var o_warehouse = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).o_warehouse) ? null : JSON.parse(data.x_return_mesg).o_warehouse
                var o_whseid = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).o_whseid) ? null : JSON.parse(data.x_return_mesg).o_whseid
                var p_batch = common.isNullOrEmpty(JSON.parse(data.x_return_mesg).p_batch) ? null : JSON.parse(data.x_return_mesg).p_batch
                logmsg("==========仓库名称为"+o_warehouse+"===========仓库代码为"+o_whseid)
                if (o_warehouse != null) {
                    var o_warehouse_list = o_warehouse.split('-');
                    //仓库名称
                    o_warehouse = o_warehouse_list[o_warehouse_list.length-1]
                    var location_list = $.queryService.select("md_location").eq("name", o_warehouse).findAll("id","code")
                    if (location_list.length <= 0) {
                        //throw '返回的仓库不正确'
                        throw $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.wrong_warehouse");
                    } else {
                        line_list.forEach(function (line){
                            if (line.lot_no==p_batch || line.lot_no.replaceAll("[‘’]", "")==p_batch){
                                $.queryService.createUpdate("tm_shipment_line")
                                    .eq("id",line.id)
                                    .set("reservoir_area",o_warehouse)
                                    .set("reservoir_area_id",location_list[0].id)
                                    .set("reservoir_area_code",location_list[0].code)
                                    .update()
                            }
                        })
                    }
                }
            })
        } catch (e) {
            interface_log_map.put("error_message",e);	//异常信息
        }
        if(JSON.parse(result).bizcode=='10000'){
            //调用成功
            interface_log_map.put("interface_status","10");	//接口状态-正常
        }else{
            //调用失败
            interface_log_map.put("error_message",JSON.parse(result).bizmsg);	//异常信息
            interface_log_map.put("interface_status","20");	//接口状态-异常
        }
        interface_log_map.put("interface_code","get_warehouse_info_by_lot");	//接口代码
        interface_log_map.put("interface_name","根据lot号获取仓库信息接口");	//接口描述
        interface_log_map.put("interface_type","HTTP");	//接口类型
        interface_log_map.put("external_system","WMS");	//外部系统
        interface_log_map.put("interface_way","发起");	//接口方式
        interface_log_map.put("request_data",common.toJson(push_list));	//请求报文
        interface_log_map.put("response_data",result);	//响应报文
        $.queryService.insert("tm_interface_log",interface_log_map);
        response.code = "none";
        response.message = $.getProject().getMessageSourceAccessor().getMessage("response.tm_get_warehouse_info.success");
    }

}


//国内运单刷新预计到达日期
actions.updateLocalEtaForInlandBs = function($,namespace, request, response) {
  logger.info("==========updateLocalEtaForInlandBs========start=======")
  var rows = request.body.selectedRows;
  var checkXlaneDate = common.hashMap();
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i]
    if (row.order_type.indexOf("国内")>=0){
      //处理时效
      if (row.execute_bu == 'CMBU' || row.execute_bu == 'MMBU') {
        var valid_days = common.isNullOrEmpty(row.equipment) ? 5 : (row.equipment.toString().indexOf('公铁')>=0 ? 15 : 5);
        var valid_source_location_city = common.isNullOrEmpty(row.source_location_city) ? row.sour__city : row.source_location_city;
        var valid_dest_location_city = common.isNullOrEmpty(row.dest_location_city) ? row.dest__city : row.dest_location_city;
        if (!common.isNullOrEmpty(valid_source_location_city) && !common.isNullOrEmpty(valid_dest_location_city)) {
          var checkXlaneStr = valid_source_location_city + '_' + valid_dest_location_city
          if (!checkXlaneDate[checkXlaneStr]) {
            var checkXlaneDateList = $.queryService.select("md_x_lane").eq("source_location_city", valid_source_location_city).eq("dest_location_city", valid_dest_location_city).findAll();
            if (checkXlaneDateList.length > 0) {
              for (var i = 0; i < checkXlaneDateList.length; i++) {
                if (checkXlaneDateList[i].is_active == '1') {
                  checkXlaneDate.put(checkXlaneStr, checkXlaneDateList[i].valid_days)
                  break;
                }
              }
            }
          }
          valid_days = !checkXlaneDate[checkXlaneStr] ? valid_days : (common.isNullOrEmpty(row.equipment) ? checkXlaneDate[checkXlaneStr] : (row.equipment.toString().indexOf('公铁')>=0 ? 10+parseInt(checkXlaneDate[checkXlaneStr]) : checkXlaneDate[checkXlaneStr]))
          logmsg("==========valid_days===" + valid_days);
          logmsg("==========checkXlaneDate[checkXlaneStr]===" + checkXlaneDate[checkXlaneStr]);
        }
        row.local_eta = common.getNewDayToDayStrForInsert(new Date(new Date(row.early_pickup_date).getTime() + valid_days*1000*24*60*60))
      }
    }
  }

  $.queryService.batchUpdate("tm_shipment", rows, "local_eta");
  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logger.info("==========updateLocalEtaForInlandBs=========end========")
}


//刷新CMBU/MMBU国内运单-localEta
tasks.updateCmbuOrMmbuLocalEta = function($, taskContext, args){
  logmsg("===============updateCmbuOrMmbuLocalEta==============start===========")
  var selectSql = "select bs.*,sour.city as sour__city, dest.city as dest__city from tri_tm_shipment bs left join tri_md_location sour on sour.id = bs.source_location_id left join tri_md_location dest on dest.id = bs.dest_location_id where bs.order_type like '国内%' and bs.execute_bu in ('CMBU','MMBU') and bs.insert_date > sysdate - 184";
  var selectData = $.queryService.jdbcTemplate.queryForList(selectSql);
  if (selectData.length > 0) {
    var checkXlaneDate = common.hashMap();
    for (var i = 0; i < selectData.length; i++) {
      var row = selectData[i]
      if (row.order_type.indexOf("国内")>=0){
        //处理时效
        if (row.execute_bu == 'CMBU' || row.execute_bu == 'MMBU') {
          var valid_days = common.isNullOrEmpty(row.equipment) ? 5 : (row.equipment.toString().indexOf('公铁')>=0 ? 15 : 5);
          var valid_source_location_city = common.isNullOrEmpty(row.source_location_city) ? row.sour__city : row.source_location_city;
          var valid_dest_location_city = common.isNullOrEmpty(row.dest_location_city) ? row.dest__city : row.dest_location_city;
          if (!common.isNullOrEmpty(valid_source_location_city) && !common.isNullOrEmpty(valid_dest_location_city)) {
            var checkXlaneStr = valid_source_location_city + '_' + valid_dest_location_city
            if (!checkXlaneDate[checkXlaneStr]) {
              var checkXlaneDateList = $.queryService.select("md_x_lane").eq("source_location_city", valid_source_location_city).eq("dest_location_city", valid_dest_location_city).findAll();
              if (checkXlaneDateList.length > 0) {
                for (var j = 0; j < checkXlaneDateList.length; j++) {
                  if (checkXlaneDateList[j].is_active == '1') {
                    checkXlaneDate.put(checkXlaneStr, checkXlaneDateList[j].valid_days)
                    break;
                  }
                }
              }
            }
            valid_days = !checkXlaneDate[checkXlaneStr] ? valid_days : (common.isNullOrEmpty(row.equipment) ? checkXlaneDate[checkXlaneStr] : (row.equipment.toString().indexOf('公铁')>=0 ? 10+parseInt(checkXlaneDate[checkXlaneStr]) : checkXlaneDate[checkXlaneStr]))
            logmsg("==========valid_days===" + valid_days);
            logmsg("==========checkXlaneDate[checkXlaneStr]===" + checkXlaneDate[checkXlaneStr]);
          }
          row.local_eta = common.getNewDayToDayStrForInsert(new Date(new Date(row.early_pickup_date).getTime() + valid_days*1000*24*60*60 + 1000*60*60*8))
        }
      }
    }

    $.queryService.batchUpdate("tm_shipment", selectData, "local_eta");
  }
  logmsg("===============updateCmbuOrMmbuLocalEta===============end============")
}


/**
* 运单头调整预算号
* 描述: 点击运单，调整预算号信息。同时批量更新运单明细预算号。
* @param $
* @auth hss 20250423
*/
actions.tbu_update_budget_number = function($, namespace, request, response) {
    logger.info("===================开始执行》修改预算号数据========================")
    var actionData = request.body;
    var rows = actionData.selectedRows;//获取勾选数据
    var aux = actionData.aux;//获取弹出框数据
    var shipmentList =common.arrayList();
    var lineList = common.arrayList();
    logger.info("aux============="+common.toJson(aux))
     //循环获取数据
     rows.forEach(function(row){
      //=======杂项才执行修改
      if(row.execute_bu == 'TBU' && row.business_type.indexOf("杂项") >=0){
         row.put("budget_number",aux.budget_number);//头上预算号
          shipmentList.add(row);
        //查询明细数据
        var dataList=$.queryService.select("tm_shipment_line").eq("shipment_id", row.id).findAll();
        dataList.forEach(function(lns){
            lns.put("budget_number",aux.budget_number);
            lineList.add(lns)
        });
      }
     });
      //==更新运单头
      if (shipmentList.size()>0){
        $.queryService.batchUpdate("tm_shipment",shipmentList,"budget_number");
      }
      //==更新运单明细
      if (lineList.size()>0){
        $.queryService.batchUpdate("tm_shipment_line",lineList,"budget_number");
      }
   //返回信息
   response.code = "none";
   response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
 }


//运单明细-回退基础订单明细
/*
* 1.数据校验:运单状态为已完成不能回退
* 2.回退逻辑:
    2.1.运单/对应运输订单的总功率、总数量、总托数、免费片数字段数据回调
    2.2.更新对应基础订单明细的未发放数量、已发放数量、未发放托盘数、已发放托盘数、免费片数
* */
actions.tm_back_order_base_lines = function($,namespace, request, response) {
  logmsg("=====tm_back_order_base_lines========start==========")
  var rows = request.body.selectedRows;
  logmsg("=====勾选的数据为"+common.toJson(rows))

  //1、数据查询及运单状态校验
  var orderReleaseLineIdList = common.arrayList();
  rows.forEach(function (row) {
    if (common.isNullOrEmpty(row.order_base_line_id)) {
      throw '运单明细['+ row.shipping_advice_line_no +']无对应基础订单明细，无法回退'
    }
    orderReleaseLineIdList.add(row.order_release_line_id);
  })


  if (orderReleaseLineIdList.length > 0) {
    //2、订单明细ID有值，则查询订单数据
    var orderReleaseLineDataList = $.queryService.select("tm_order_release_line").in("id", orderReleaseLineIdList).findAll();
    if (orderReleaseLineDataList.length > 0) {
      //3、订单明细数据有值，则获取订单ID
      var orderReleaseIdList = common.arrayList();//运输订单ID
      var orderBaseLineIdList = common.arrayList();
      for (var i = 0; i < orderReleaseLineDataList.length; i++) {
        orderReleaseIdList.add(orderReleaseLineDataList[i].order_release_id);
        orderBaseLineIdList.add(orderReleaseLineDataList[i].order_base_line_id);
      }
      if (orderReleaseIdList.length > 0) {
        //4、订单ID有值，则查询运单数据
        var shipmentDataList = $.queryService.select("tm_shipment").in("order_release_id", orderReleaseIdList).findAll();
        if (shipmentDataList.length > 0) {
          //5、运单数据有值，则判断运单状态并获取运单id
          var shipmentIdList = common.arrayList();
          for (var i = 0; i < shipmentDataList.length; i++) {
            if (shipmentDataList[i].complete_status == 'COMPLETED') {
              throw '运单['+ shipmentDataList[i].shipment_no +']已确认，无法回退运单明细'
            }
            shipmentIdList.add(shipmentDataList[i].id);
          }
          if (orderBaseLineIdList.length > 0) {
            //6、基础订单明细ID有值，则查询基础订单明细数据
            var orderBaseLineDataList = $.queryService.select("tm_order_base_line").in("id", orderBaseLineIdList).findAll();
            if (orderBaseLineDataList.length > 0) {
              //7、基础订单明细有值，则获取基础订单ID，并构造基础订单明细更新信息
              var orderBaseIdList = common.arrayList();
              for (var i = 0; i < orderBaseLineDataList.length; i++) {
                orderBaseIdList.add(orderBaseLineDataList[i].order_base_id);
                for (var j = 0; j < orderReleaseLineDataList.length; j++) {
                  if (orderReleaseLineDataList[j].order_base_line_id == orderBaseLineDataList[i].id) {
                    orderBaseLineDataList[i].unreleased_qty = common.isNullOrEmpty(orderBaseLineDataList[i].unreleased_qty) ? 0 : orderBaseLineDataList[i].unreleased_qty
                    orderBaseLineDataList[i].released_qty = common.isNullOrEmpty(orderBaseLineDataList[i].released_qty) ? 0 : orderBaseLineDataList[i].released_qty
                    orderBaseLineDataList[i].unreleased_pallets = common.isNullOrEmpty(orderBaseLineDataList[i].unreleased_pallets) ? 0 : orderBaseLineDataList[i].unreleased_pallets
                    orderBaseLineDataList[i].released_pallets = common.isNullOrEmpty(orderBaseLineDataList[i].released_pallets) ? 0 : orderBaseLineDataList[i].released_pallets

                    orderReleaseLineDataList[j].qty = common.isNullOrEmpty(orderReleaseLineDataList[j].qty) ? 0 : orderReleaseLineDataList[j].qty
                    orderReleaseLineDataList[j].pallets = common.isNullOrEmpty(orderReleaseLineDataList[j].pallets) ? 0 : orderReleaseLineDataList[j].pallets

                    orderBaseLineDataList[i].unreleased_qty = parseInt(orderBaseLineDataList[i].unreleased_qty) + parseInt(orderReleaseLineDataList[j].qty)
                    orderBaseLineDataList[i].released_qty = parseInt(orderBaseLineDataList[i].released_qty) - parseInt(orderReleaseLineDataList[j].qty)
                    orderBaseLineDataList[i].unreleased_pallets = parseInt(orderBaseLineDataList[i].unreleased_pallets) + parseInt(orderReleaseLineDataList[j].pallets)
                    orderBaseLineDataList[i].released_pallets = parseInt(orderBaseLineDataList[i].released_pallets) - parseInt(orderReleaseLineDataList[j].pallets)
                  }
                }
              }
              //8、删除运单明细、运输订单明细
              $.queryService.delete("tm_shipment_line").in("order_release_line_id", orderReleaseLineIdList).execute();
              $.queryService.delete("tm_order_release_line").in("id", orderReleaseLineIdList).execute();
              //9、更新对应基础订单明细字段
              logmsg("=========orderBaseLineDataList==========" + orderBaseLineDataList);
              $.queryService.batchUpdate("tm_order_base_line", orderBaseLineDataList, "unreleased_qty", "released_qty", "unreleased_pallets", "released_pallets");
              //10、回调运输订单、运单头部数据
              var orCheckSql = "select nvl(sum(line.qty), 0) as qty_sum, nvl(sum(line.pallets),0) as pallets_sum, nvl(sum(line.free_qty),0) as free_qty_sum, nvl(sum(line.qty*line.power),0) as power_sum, tor.id,count(1) from tri_tm_order_release tor left join tri_tm_order_release_line line on tor.id = line.order_release_id and line.scp_deleted!='Y' where  tor.id in "+orderReleaseIdList.toString().replace("[","(").replace("]",")")+ " group by tor.id";
              logmsg("=========orCheckSql==========" + orCheckSql);
              var orCheckList = $.queryService.jdbcTemplate.queryForList(orCheckSql);
              for (var i = 0; i < orCheckList.length; i++) {
                $.queryService.createUpdate("tm_order_release").eq("id", orCheckList[i].id)
                                                          .set("qty", orCheckList[i].qty_sum)
                                                          .set("pallets", orCheckList[i].pallets_sum)
                                                          .set("free_qty", orCheckList[i].free_qty_sum)
                                                          .set("power", orCheckList[i].power_sum)
                                                          .set("total_mw", (orCheckList[i].power_sum/1000000).toFixed(4))
                                                          .update();
                $.queryService.createUpdate("tm_shipment").eq("order_release_id", orCheckList[i].id)
                                                          .set("qty", orCheckList[i].qty_sum)
                                                          .set("pallets", orCheckList[i].pallets_sum)
                                                          .set("free_qty", orCheckList[i].free_qty_sum)
                                                          .set("power", orCheckList[i].power_sum)
                                                          .set("total_mw", (orCheckList[i].power_sum/1000000).toFixed(4))
                                                          .update();

              }
              //11、回调基础订单头部数据
              for (var i = 0; i < orderBaseIdList.length; i++) {
                var check_sql = "select sum(released_qty) as released_sum,sum(unreleased_qty) as unreleased_sum,sum(QTY) as qty_sum from tri_tm_order_base_line where scp_deleted!='Y' and order_base_id = '"+ orderBaseIdList[i] +"'";
                var check_list = $.queryService.jdbcTemplate.queryForList(check_sql);
                logmsg("=========check_list[0].qty_sum==========" + check_list[0].qty_sum);
                logmsg("=========check_list[0].unreleased_sum==========" + check_list[0].unreleased_sum);
                logmsg("=========check_list[0].unreleased_sum == 0==========" + (check_list[0].unreleased_sum == 0));
                logmsg("=========check_list[0].qty_sum > check_list[0].unreleased_sum==========" + (check_list[0].qty_sum > check_list[0].unreleased_sum));
                if (check_list[0].released_sum.toString() == check_list[0].qty_sum.toString()) {
                  // 全部发放
                  $.queryService.createUpdate("tm_order_base").eq("id",orderBaseIdList[i]).set("released_qty",check_list[0].qty_sum).set("unreleased_qty",0).set("status","released").update();
                }else if (check_list[0].unreleased_sum.toString() == check_list[0].qty_sum.toString()) {
                  // 未发放
                  $.queryService.createUpdate("tm_order_base").eq("id",orderBaseIdList[i]).set("released_qty",check_list[0].released_sum).set("unreleased_qty",check_list[0].unreleased_sum).set("status","new").update();
                }else {
                  // 部分发放
                  $.queryService.createUpdate("tm_order_base").eq("id",orderBaseIdList[i]).set("released_qty",check_list[0].released_sum).set("unreleased_qty",check_list[0].unreleased_sum).set("status","partial_released").update();
                }
              }
            }
          }
        }
      }
    }
  }
  response.code = "none";
  response.message = "回退成功";
  logmsg("=====tm_back_order_base_lines=========end===========")
}
//运单-仓库附件上传
actions.tm_upload_warehouse_file_upload = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var aux = request.body.aux;
    var warehouse_file=aux.warehouse_file
    logmsg("=========warehouse_file=========" + warehouse_file);

    var fileCodeList = warehouse_file.split('|')
    var fileList = common.arrayList();
    logmsg("=========fileCodeList=========" + fileCodeList);
    for (var i = 0; i < fileCodeList.length; i++) {
      var fileId = fileCodeList[i].split('=')[1]
      logmsg("=========fileId=========" + fileId);
      var doc = $.documentService.get(fileId);
      if(!common.isNullOrEmpty(doc)){
          fileList.add(doc);
      }
      logmsg("=========doc=========" + common.toJson(doc));
    }

    rows.forEach(function (row){
      var warehouse_file1 = '';
      for (var i = 0; i < fileList.length; i++) {
          var document = new Document((row.shipment_no+'-'+fileList[i].filename),fileList[i].getBytes(), fileList[i].mime);
          var code1 = $.documentService.save(document)
          var fileName = row.shipment_no+'-'+fileList[i].filename+'='+code1
          warehouse_file1 = (warehouse_file1=='') ? fileName : (warehouse_file1+'|'+fileName);
      }
        row.warehouse_file=warehouse_file1
        row.warehouse_file_remark=aux.warehouse_file_remark
    })
    $.queryService.batchUpdate("tm_shipment", rows,"warehouse_file","warehouse_file_remark")
    response.message = "上传成功";
}

//运单-发送仓库按钮
actions.tmShipmentSendToWarehouse = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.bl_no==null?"":row.bl_no
    }));
    //按照填单号分组发送邮件
    map.forEach(function (key,list){
        logmsg("====提单号为"+key)
        common.tmShipmentSendToWarehouseEmailFunc($,key,list)
    })
    response.message = "发送成功";
}
//运单-取消发送仓库按钮
actions.tmShipmentSendToWarehouseCancel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var map = rows.stream().collect(Collectors.groupingBy(function (row) {
        return row.bl_no==null?"":row.bl_no
    }));
    //按照填单号分组发送邮件
    map.forEach(function (key,list){
        logmsg("====提单号为"+key)
        common.tmShipmentSendToWarehouseEmailFunc($,key,list,'取消')
    })
    response.message = "发送成功";
}

//运单-修改结算公司
actions.tm_esbu_sp_update_clearing_company = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    rows.forEach(function (row){
        row.put("clearing_company",request.body.aux.clearing_company)
        row.put("clearing_company_name",request.body.aux.clearing_company_name)
        row.put("clearing_company_erpid",request.body.aux.clearing_company_erp_id)
    })
    $.queryService.batchUpdate("tm_shipment",rows,"clearing_company","clearing_company_name","clearing_company_erpid");
    response.message = "更新成功";
}
//运单-运单确认时校验是否有交易路径
actions.tm_shipment_confirm_check_sales_route = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var header = common.hashMap();//头
    var isEvent=false;
    var config_all_list=$.queryService.select("md_transaction_path_match_ac_set").findAll()
    var product_list=$.queryService.select("md_product_query").eq("type","靠架").findAll()
    var or_id_list=common.arrayList()
    rows.forEach(function (row){
        or_id_list.add(row.order_release_id)
    })
    rows=$.queryService.select("tm_cmbu_oversea_shipment_query").in("order_release_id",or_id_list).findAll()
    rows.forEach(function (row){
        row.check_continue=false
        var sl_list=$.queryService.select("tm_shipment_line").eq("shipment_id",row.id).findAll()
        logmsg("====运单明细长度为"+sl_list.size())
        if(sl_list.size()<=0){
            //250918 gaoyang 运单确认不在校验头上的账套
            // //无明细
            // if(common.isNullOrEmpty(row.clearing_company)){
            //     throw row.shipment_no+"结算公司为空,不能确认"
            // }
        }else{
            //有明细
            //F条款
            sl_list.forEach(function (sl){
                if(common.isNullOrEmpty(sl.sales_route)){
                    isEvent=true
                }
                if(row.inco_term.indexOf("F")==0 && row.shipment_type=='2'){
                    row.check_continue=true
                }else if(row.inco_term.indexOf("C")==0 && (row.shipment_type=='2' || row.shipment_type=='3' ||  row.shipment_type=='5' || row.shipment_type=='6' || row.shipment_type=='7')){
                    row.check_continue=true
                }else if(row.inco_term.indexOf("D")==0 && (row.shipment_type=='2' || row.shipment_type=='3' ||  row.shipment_type=='5' || row.shipment_type=='6' || row.shipment_type=='7' || row.shipment_type=='4')){
                    row.check_continue=true
                }
                if(row.check_continue  && common.isNullOrEmpty(sl.ac_set)){
                    logmsg("---我是jinlail")
                    if(common.isNullOrEmpty(sl.out_bond_inco_term)){
                      //250918 gaoyang 不在校验关键数据
                        // throw row.shipment_no+'明细缺少账套,不能确认'
                    }else{
                        //重新匹配账套
                        product_list.forEach(function (product){
                            if(product.code==sl.product_code && !common.isNullOrEmpty(sl.gpi)){
                                //是靠架的物料,使用相同gpi下其他的交易路径
                                var sales_route_list=$.queryService.select("tm_shipment_line_with_sp").eq("sp__bl_no",row.bl_no).eq("gpi",sl.gpi).isNotNull("sales_route").findAll("sales_route")
                                logmsg("====交易路径结果"+common.toJson(sales_route_list))
                                if(sales_route_list.size()>0){
                                    sl.sales_route=sales_route_list[0].sales_route
                                }
                            }
                        })
                        if(common.isNullOrEmpty(sl.sales_route)){
                          //250918 gaoyang 不在校验关键数据
                            // throw row.shipment_no+'明细缺少账套,不能确认'
                        }else{
                            //匹配结算公司
                            sl.sp__shipment_type=row.shipment_type
                            sl.ac_set=common.get_ac_set_by_trans_path($,sl.sales_route,sl.out_bond_inco_term,sl.customer_inco_term,sl,config_all_list)
                            if(common.isNullOrEmpty(sl.ac_set)){
                              //250918 gaoyang 不在校验关键数据
                                // throw row.shipment_no+'根据['+sl.out_bond_inco_term+']和['+row.customer_inco_term+']匹配不到账套,不能确认'
                            }else{
                                $.queryService.createUpdate("tm_shipment_line").eq("id",sl.id).set("ac_set",sl.ac_set).set("ac_set_source","匹配").update()
                            }
                        }
                    }
                }

            })
        }

    })

    header.is_exsit_no_sales_route=isEvent;
    //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "SalesRouteEvent",
        value: header
    };
}

//国内运单刷新签收信息
actions.updateSignDataForInlandBs = function($,namespace, request, response) {
  logger.info("==========updateSignDataForInlandBs========start=======")
  var rows = request.body.selectedRows;
  var settlementList = common.arrayList();

  for (var i = 0; i < rows.length; i++) {
    var row = rows[i]

    var selectSignQtyAndPowerSql = "select bs2.shipment_no, bs.Bl_No, nvl(sum(ie.sign_qty), 0) as sign_qty, NVL(max(bs2.single_power), (SELECT MAX(LINE.POWER) FROM TRI_TM_SHIPMENT_LINE LINE left join tri_tm_shipment bs3 on bs3.shipment_no = line.shipment_no WHERE bs3.bl_no = BS.Bl_No)) as single_power from tri_tm_ie_shipmentstatus ie left join tri_tm_shipment bs on bs.shipment_no = ie.shipment_no left join tri_tm_shipment bs2 on bs2.bl_no = bs.bl_no and bs2.execute_bu = bs.execute_bu where ie.shipment_no = '"+ row.shipment_no +"' group by bs2.shipment_no, bs.Bl_No, bs.single_power"
    logger.info("===========selectSignQtyAndPowerSql=====================" + selectSignQtyAndPowerSql)
    var selectSignQtyAndPowerList = $.queryService.jdbcTemplate.queryForList(selectSignQtyAndPowerSql);
    if (selectSignQtyAndPowerList.length > 0) {
      row.total_sign_qty = selectSignQtyAndPowerList[0].sign_qty;
      if (common.isNullOrEmpty(selectSignQtyAndPowerList[0].sign_qty) || common.isNullOrEmpty(selectSignQtyAndPowerList[0].single_power) || selectSignQtyAndPowerList[0].sign_qty == 0 || selectSignQtyAndPowerList[0].single_power == 0) {
        row.total_sign_power = 0;
      }else {
        row.total_sign_power = selectSignQtyAndPowerList[0].sign_qty*selectSignQtyAndPowerList[0].single_power;
      }
    }

    var settlements = $.queryService.select("tm_settlement").eq("shipment_no",row.shipment_no).findAll();
    if (settlements.length > 0) {
      settlements[0].total_sign_qty = row.sign_qty;
      settlements[0].total_sign_power = row.total_sign_power;
      settlementList.add(settlements[0])
    }
  }

  $.queryService.batchUpdate("tm_shipment", rows, "total_sign_qty", "total_sign_power");
  $.queryService.batchUpdate("tm_settlement", settlementList, "total_sign_qty", "total_sign_power");
  response.code = "none";
  response.message =$.getProject().getMessageSourceAccessor().getMessage("response.success");
  logger.info("==========updateSignDataForInlandBs=========end========")
}
//储能-物流审批判断成本中心为0弹出提示需要筛选会计科目
actions.tm_check_cost_center_zero = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var header = common.hashMap();//头
    var isEvent=false;
    var settlement_id_list=common.arrayList()
    rows.forEach(function (row){
        settlement_id_list.add(row.id)
    })
    var cost_share_list=$.queryService.select("tm_settlement_cost_share").in("settlement_id",settlement_id_list).findAll()
    cost_share_list.forEach(function (share){
         if(share.cost_center=='0' && common.isNullOrEmpty(share.accounting_subject)){
             isEvent=true
         }
    })
    header.is_zero_cost_center=isEvent;
    logmsg("是否有为0的"+isEvent)
    //查询参数返回给页面
    response.code = "dataset";
    response.data = {
        name: "CostCenterEvent",
        value: header
    };
}
// 运单换单备注--打开panel
actions.shipRemarkListOpenPanel = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var datas = common.arrayList();
    if (rows.length > 0) {
        var row=rows[0]
        datas=$.queryService.select("tm_order_base_remark").eq("shipment_no",row.shipment_no).orderBy("insert_date", true).findAll()
    }
    var count=1;
    datas.forEach(function (item) {
        item.put("_TX_CODE","I")
        item.put("seq_id",count)
        count++
    })
    response.setCode('dataset')
    response.appendCode('raw_event')
    //国内运力登记
    response.appendData({
        'name': 'shipRemarkData',
        'value': {
            rows: datas
        }
    })
    response.appendData(common.arrayList({
        'rawEventName': 'shipRemarkData.showDialog',
        'rawEventData': 'data'
    }))
}
// 运单换单备注确认按钮
actions.shipRemarkDataSubmit = function($,namespace, request, response) {
    var aux = request.body.aux;
    var remarkList = aux.shipRemarkData.rows;  //备注信息
    var rows = aux.rows   //勾选的运单
    logmsg("remarkList===========" + remarkList);

    if (rows.length <= 0) {
        throw '请勾选运单进行操作';
    }

    var insertList = common.arrayList();
    var deleteStr = '';

    for (var i = 0; i < rows.length; i++) {
        if (i == 0) {
            deleteStr = "'" + rows[0].shipment_no + "'";
        }else {
            deleteStr = deleteStr + ",'" + rows[i].shipment_no + "'";
        }

        var scp_onload_remark = "";
        var shipment_no = rows[i].shipment_no;
        remarkList.forEach(function (remark) {
            var insertMap = common.hashMap();
            insertMap.put("shipment_no",shipment_no)
            insertMap.put("scp_change_code",remark.scp_change_code)
            insertMap.put("remark",remark.remark)
            insertList.add(insertMap);

            scp_onload_remark = (scp_onload_remark == "") ? (remark.scp_change_code + ":" + remark.remark +";") : (scp_onload_remark + "\n\t" + (remark.scp_change_code + ":" + remark.remark) +";");
        })
        $.queryService.createUpdate("tm_shipment").eq("shipment_no",shipment_no).set("scp_onload_remark",scp_onload_remark).update();
    }

    if (remarkList.length <= 0 || insertList.length > 0) {
        logmsg("deleteStr===========" + deleteStr);
        var delete_sql = "delete from tri_tm_order_base_remark where shipment_no in ("+ deleteStr +")";
        logmsg("delete_sql===========" + delete_sql);
        $.queryService.jdbcTemplate.update(delete_sql)
    }

    if (insertList.length > 0) {
        $.queryService.batchInsert("tm_order_base_remark",insertList);
    }


    response.code = 'none';
    response.message = '操作成功'
}
//装车计划同步承运商
actions.tm_loading_plan_to_carrier = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    //调用装车计划同步承运商公共方法
    common.transport_task_synchronization($, rows)
    response.message = "推送成功";
}

/**
 * 运单明细导出
 * 描述: 导出配载信息
 * @param $
 * @auth hss 20250220
 */
servletActions.tmSrmPackingSearchExcelOutForSpl = function($, queryName, request, httpResponse){
    logger.info("======tmSrmPackingSearchExcelOutForSpl======开始======")
    var rows = request.body.selectedRows;
    logger.info("======rows======" + rows);
    var order_ids=common.arrayList()
    if (rows.length <= 0) {
        throw '请勾选至少一条数据导出'
    }else{
        rows.forEach(function (row){
            order_ids.add(row.order_release_id)
        })
    }
    var shipment_ids = $.queryService.select("tm_shipment").in("shipment_type","1,2").in("order_release_id", order_ids).findAll("id")
    var shipment_id_list=common.arrayList()
    shipment_ids.forEach(function (sp){
        shipment_id_list.add(sp.id)
    })
    //查询明细进行取值处理
    rows=$.queryService.select("tm_shipment_line_query").in("shipment_id",shipment_id_list).findAll()
    //一、数据查询
    var tmSrmPackingIdList = common.arrayList();
    var tmSrmPackingIdStr = '';
    var tmSrmPackingIdCount1 = 0;
    var tmSrmPackingIdCount2 = 0;
    var dataList = common.arrayList();

    for (var i = 0; i < rows.length; i++) {
        tmSrmPackingIdCount1++;
        tmSrmPackingIdCount2++;
        if (tmSrmPackingIdCount1 <= 500) {
            tmSrmPackingIdStr = getWhereInStr(tmSrmPackingIdStr,rows[i].id);
        }else {
            var dataSql = "SELECT\n" +
                "\tpallet.business_type,\n" +
                "\ttts.order_type,\n" +
                "\tpallet.batch_no,\n" +
                "\tpallet.site_no,\n" +
                "\tpallet.packing_list_no,\n" +
                "\tpallet.project_code,\n" +
                "\tpallet.project_name,\n" +
                "\ttts.inco_term AS incoterm,\n" +
                "\tpallet.supplier,\n" +
                "\tpallet.source_location_description AS source_destination,\n" +
                "\tpallet.initial_supplier as dest_supplier,\n" +
                "\tpallet.initial_address_name as dest_location_description,\n" +
                "\tpallet.equipment,\n" +
                "\tpallet.new_ac_set,\n" +
                "\tline.product_name,\n" +
                "\tline.item_goods,\n" +
                "\tline.weight_per,\n" +
                "\tline.qty,\n" +
                "\tline.packing_specification,\n" +
                "\tline.net_weight,\n" +
                "\tpallet.weight AS total_weight,\n" +
                "\tline.gross_weight,\n" +
                "\tpallet.volume_per_pallet,\n" +
                "\tpallet.length,\n" +
                "\tpallet.width,\n" +
                "\tpallet.height,\n" +
                "\tpallet.specification,\n" +
                "\tpallet.pallet_number,\n" +
                "\tpallet.plastic_packaging_material,\n" +
                "\tpallet.package_type,\n" +
                "\tCASE WHEN tts.shipment_type = 2 THEN tts.carrier ELSE NULL END AS Forwarder,\n" +
                "\ttts.PORT_OF_DEST_LOCATION_NAME AS ProjectCountry,\n" +
                "\ttts.local_etd AS LoadingDate,\n" +
                "\t1 AS Containers,\n" +
                "\ttts.container_no,\n" +
                "\ttts.seal_no,\n" +
                "\tline.net_weight,\n" +
                "\ttts.truck_no,\n" +
                "\ttts.driver_name,\n" +
                "\ttts.driver_tel,\n" +
                "\ttts.bl_no,\n" +
                "\t1 AS pkgs\n" +
                "FROM\n" +
                "\ttri_tm_shipment_item line\n" +
                "LEFT JOIN tri_tm_shipment_line pallet ON\n" +
                "\tpallet.id = line.shipment_line_id\n" +
                "LEFT JOIN tri_tm_shipment tts\n" +
                "\tON pallet.shipment_no = tts.SHIPMENT_NO \t\n" +
                "WHERE\n" +
                "\tPALLET.id IN ("+ tmSrmPackingIdStr +")\n" +
                "ORDER BY\n" +
                "\tpallet.pallet_number DESC"
            // logger.info("======dataSql======" + dataSql);
            var dataList1 = $.queryService.jdbcTemplate.queryForList(dataSql)
            // logger.info("======dataList1======" + dataList1);
            dataList.addAll(dataList1);
            tmSrmPackingIdCount1 = 0;
            tmSrmPackingIdStr = '';
            tmSrmPackingIdStr = getWhereInStr(tmSrmPackingIdStr,rows[i].id);
        }

        if (tmSrmPackingIdCount2 == rows.length && tmSrmPackingIdStr != '') {
            var dataSql = "SELECT\n" +
                "\tpallet.business_type,\n" +
                "\ttts.order_type,\n" +
                "\tpallet.batch_no,\n" +
                "\tpallet.site_no,\n" +
                "\tpallet.packing_list_no,\n" +
                "\tpallet.project_code,\n" +
                "\tpallet.project_name,\n" +
                "\ttts.inco_term AS incoterm,\n" +
                "\tpallet.supplier,\n" +
                "\tpallet.source_location_description AS source_destination,\n" +
                "\tpallet.initial_supplier as dest_supplier,\n" +
                "\tpallet.initial_address_name as dest_location_description,\n" +
                "\tpallet.equipment,\n" +
                "\tpallet.new_ac_set,\n" +
                "\tline.product_name,\n" +
                "\tline.item_goods,\n" +
                "\tline.weight_per,\n" +
                "\tline.qty,\n" +
                "\tline.packing_specification,\n" +
                "\tline.net_weight,\n" +
                "\tpallet.weight AS total_weight,\n" +
                "\tline.gross_weight,\n" +
                "\tpallet.volume_per_pallet,\n" +
                "\tpallet.length,\n" +
                "\tpallet.width,\n" +
                "\tpallet.height,\n" +
                "\tpallet.specification,\n" +
                "\tpallet.pallet_number,\n" +
                "\tpallet.plastic_packaging_material,\n" +
                "\tpallet.package_type,\n" +
                "\tCASE WHEN tts.shipment_type = 2 THEN tts.carrier ELSE NULL END AS Forwarder,\n" +
                "\ttts.PORT_OF_DEST_LOCATION_NAME AS ProjectCountry,\n" +
                "\ttts.local_etd AS LoadingDate,\n" +
                "\t1 AS Containers,\n" +
                "\ttts.container_no,\n" +
                "\ttts.seal_no,\n" +
                "\tline.net_weight,\n" +
                "\ttts.truck_no,\n" +
                "\ttts.driver_name,\n" +
                "\ttts.driver_tel,\n" +
                "\ttts.bl_no,\n" +
                "\t1 AS pkgs\n" +
                "FROM\n" +
                "\ttri_tm_shipment_item line\n" +
                "LEFT JOIN tri_tm_shipment_line pallet ON\n" +
                "\tpallet.id = line.shipment_line_id\n" +
                "LEFT JOIN tri_tm_shipment tts\n" +
                "\tON pallet.shipment_no = tts.SHIPMENT_NO \t\n" +
                "WHERE\n" +
                "\tPALLET.id IN ("+ tmSrmPackingIdStr +")\n" +
                "ORDER BY\n" +
                "\tpallet.pallet_number DESC"
            // logger.info("======dataSql======" + dataSql);
            var dataList1 = $.queryService.jdbcTemplate.queryForList(dataSql)
            // logger.info("======dataList1======" + dataList1);
            dataList.addAll(dataList1);
            tmSrmPackingIdCount1 = 0;
            tmSrmPackingIdStr = '';
        }
    }
    if (dataList.length <= 0) {
        throw '勾选的托盘无货物明细，无法导出'
    }
    var dataMapByPalletNumber = common.hashMap();
    for (var i = 0; i < dataList.length; i++) {
        if (!dataMapByPalletNumber[dataList[i].pallet_number]) {
            var list = common.arrayList();
            list.add(dataList[i])
            dataMapByPalletNumber.put(dataList[i].pallet_number, list)
        }else {
            dataMapByPalletNumber.get(dataList[i].pallet_number).add(dataList[i]);
        }
    }

    var sortedGroups = [];
    // 遍历所有分组，收集到数组中
    for (var key in dataMapByPalletNumber) {
        var group = dataMapByPalletNumber.get(key);
        // 为了排序，取分组中第一个元素的supplier和packing_list_no作为排序依据
        sortedGroups.push({
            key: key,
            list: group,
            supplier: group.length > 0 ? (group[0].supplier || '') : '',
            packingListNo: group.length > 0 ? (group[0].packing_list_no || '') : '' // 装箱单号字段
        });
    }

    // 核心：自定义自然排序函数
    function naturalCompare(aStr, bStr) {
        // 正则拆分：非数字前缀 + 数字部分 + 剩余字符（兼容带前缀的单号，如001CN、Z10、10AB）
        var regex = /(\D*)(\d+)(.*)/;
        var aParts = aStr.toLowerCase().match(regex) || ['', aStr, '', ''];
        var bParts = bStr.toLowerCase().match(regex) || ['', bStr, '', ''];

        // 第一步：比较非数字前缀（如CN、Z等）
        var prefixCompare = aParts[1].localeCompare(bParts[1]);
        if (prefixCompare !== 0) {
            return prefixCompare;
        }

        // 第二步：比较数字部分（转数值，而非字符串）
        var aNum = parseInt(aParts[2], 10) || 0;
        var bNum = parseInt(bParts[2], 10) || 0;
        if (aNum !== bNum) {
            return aNum - bNum;
        }

        // 第三步：数字部分相同，比较剩余字符（如001CN1和001CN2）
        return aParts[3].localeCompare(bParts[3]);
    }

    // 重新排序：先按装箱单号自然排序，再按供应商排序
    sortedGroups.sort(function(a, b) {
        // 第一步：按装箱单号自然排序（解决10在9前面的问题）
        var packingCompare = naturalCompare(a.packingListNo, b.packingListNo);

        // 如果装箱单号不同，直接按自然排序结果；如果相同，再按供应商排序
        if (packingCompare !== 0) {
            return packingCompare;
        }

        // 第二步：装箱单号相同时，按供应商字母顺序排序
        var supplierA = a.supplier.toLowerCase();
        var supplierB = b.supplier.toLowerCase();
        return supplierA.localeCompare(supplierB);
    });
    logger.info("====查出来的数据为"+common.toJson(dataList))
    //二、创建工作簿
    var workbook = new HSSFWorkbook();  //创建工作簿
    var sheet1 = workbook.createSheet("sheet1"); //创建sheet页
    //一个字符256列宽-一个汉字占两个字符
    sheet1.setColumnWidth(0, 12*256);  //列宽	Type of service 业务类型
    sheet1.setColumnWidth(1, 12*256);  //列宽	订单类型
    sheet1.setColumnWidth(2, 12*256);  //列宽	Batch NO 批次
    sheet1.setColumnWidth(3, 12*256);  //列宽	SITE NO 地块
    sheet1.setColumnWidth(4, 12*256);  //列宽	Packing List No 装箱单号
    sheet1.setColumnWidth(5, 12*256);  //列宽	ProjectNO 项目编码
    sheet1.setColumnWidth(6, 12*256);  //列宽	Project 项目名称
    sheet1.setColumnWidth(7, 12*256);  //列宽	Forwarder 货代
    sheet1.setColumnWidth(8, 12*256);  //列宽	Term 条款
    sheet1.setColumnWidth(9, 14*256);  //列宽	Project Country 项目地
    sheet1.setColumnWidth(10, 14*256);  //列宽	B/L  提单号
    sheet1.setColumnWidth(11, 20*256);  //列宽	Supplier 生产供应商
    sheet1.setColumnWidth(12, 20*256);  //列宽	Supplier's address 供应商提货地址
    sheet1.setColumnWidth(13, 20*256);  //列宽	模式
    sheet1.setColumnWidth(14, 20*256);  //列宽	Loading point 装箱点
    sheet1.setColumnWidth(15, 20*256);  //列宽	Pick up address 提货地址
    sheet1.setColumnWidth(16, 20*256);  //列宽	Loading Date装箱时间
    sheet1.setColumnWidth(17, 20*256);  //列宽	Containers 集装箱/车数
    sheet1.setColumnWidth(18, 20*256);  //列宽	Type 箱/车型
    sheet1.setColumnWidth(19, 20*256);  //列宽	Chinese name 中文品名
    sheet1.setColumnWidth(20, 20*256);  //列宽	English name 英文品名
    sheet1.setColumnWidth(21, 20*256);  //列宽	HS CODE
    sheet1.setColumnWidth(22, 20*256);  //列宽	Account 账套
    sheet1.setColumnWidth(23, 20*256);  //列宽	Material NO 料号
    sheet1.setColumnWidth(24, 20*256);  //列宽	Part No 零件号
    sheet1.setColumnWidth(25, 20*256);  //列宽	Specifications 规格
    sheet1.setColumnWidth(26, 20*256);  //列宽	KG/PCS 单支重量(kg)
    sheet1.setColumnWidth(27, 20*256);  //列宽	在范围内为\"\"(空白) 不在范围内为\"\"超范围
    sheet1.setColumnWidth(28, 20*256);  //列宽	Quantity/Package 单件数量
    sheet1.setColumnWidth(29, 20*256);  //列宽	Quantity数量
    sheet1.setColumnWidth(30, 20*256);  //列宽	Package Type 包装类型
    sheet1.setColumnWidth(31, 20*256);  //列宽	Package 件数
    sheet1.setColumnWidth(32, 20*256);  //列宽	Total net weight 净重(kg)件数*单件净重
    sheet1.setColumnWidth(33, 20*256);  //列宽	Total gross weight/package毛重/按件(kg)
    sheet1.setColumnWidth(34, 20*256);  //列宽	Total gross weight/material毛重/按行(kg)
    sheet1.setColumnWidth(35, 20*256);  //列宽	MEA 体积
    sheet1.setColumnWidth(36, 20*256);  //列宽	Length 长mm
    sheet1.setColumnWidth(37, 20*256);  //列宽	Width 宽mm
    sheet1.setColumnWidth(38, 20*256);  //列宽	Height 高mm
    sheet1.setColumnWidth(39, 20*256);  //列宽	Length*Width*Height 长*宽*高mm
    sheet1.setColumnWidth(40, 20*256);  //列宽	Label of Pallet 托盘标签
    sheet1.setColumnWidth(41, 20*256);  //列宽	Plastic packaging material 塑料包材含量(kg)
    sheet1.setColumnWidth(42, 20*256);  //列宽	集装箱号
    sheet1.setColumnWidth(43, 20*256);  //列宽	铅封号
    sheet1.setColumnWidth(44, 20*256);  //列宽	皮重
    sheet1.setColumnWidth(45, 20*256);  //列宽	车牌号
    sheet1.setColumnWidth(46, 20*256);  //列宽	司机姓名
    sheet1.setColumnWidth(47, 20*256);  //列宽	司机身份证
    sheet1.setColumnWidth(48, 20*256);  //列宽	司机电话
    sheet1.setColumnWidth(49, 20*256);  //列宽	Outsourced Galvanizing 是否委外镀锌

    //三、设置style
    //四、填充数据
    // a、首行数据
    var row0 = sheet1.createRow(0);  //第一行
    var cell0Value_list = ["Type of service 业务类型", "订单类型", "Batch NO 批次", "SITE NO 地块", "Packing List No 装箱单号", "ProjectNO 项目编码", "Project 项目名称", "Forwarder 货代", "Term 条款", "Project Country 项目地", "B/L  提单号", "Supplier 生产供应商", "Supplier's address 供应商提货地址", "模式", "Loading point 装箱点", "Pick up address 提货地址", "Loading Date装箱时间", "Containers 集装箱/车数", "Type 箱/车型", "Chinese name 中文品名", "English name 英文品名", "HS CODE", "Account 账套", "Material NO 料号", "Part No 零件号", "Specifications 规格", "KG/PCS 单支重量(kg)", "在范围内为\"\"(空白) 不在范围内为\"\"超范围", "Quantity/Package 单件数量", "Quantity数量", "Package Type 包装类型", "Package 件数", "Total net weight 净重(kg)件数*单件净重", "Total gross weight/package毛重/按件(kg)", "Total gross weight/material毛重/按行(kg)", "MEA 体积", "Length 长mm", "Width 宽mm", "Height 高mm", "Length*Width*Height 长*宽*高mm", "Label of Pallet 托盘标签", "Plastic packaging material 塑料包材含量(kg)", "集装箱号", "铅封号", "皮重", "车牌号", "司机姓名", "司机身份证", "司机电话", "Outsourced Galvanizing 是否委外镀锌"];
    var cell0Value_count = 0;
    var cell0Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell0Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell0Value_list.forEach(function(cell0Value){
        var row0_cell = row0.createCell(cell0Value_count);  //第一行-列
        if(cell0Value_count==3 || cell0Value_count==12 || cell0Value_count==13 || cell0Value_count==16 || cell0Value_count==25){
            row0_cell.setCellStyle(cell0Style2);
        }else {
            row0_cell.setCellStyle(cell0Style1);
        }
        row0_cell.setCellValue(cell0Value);
        cell0Value_count++;
    })
    //b、第二行-备注行数据
    var row1 = sheet1.createRow(1);  //第一行
    var cell1Value_list = ["必填", "必填", "非必填", "非必填", "必填，唯一单号；默认供应商预配号", "必填", "必填", "非必填", "非必填", "非必填", "非必填", "调拨时必填,简称必须统一", "必填", "不必填", "必填，直发客户用作发出方，调拨时用作收货方", "必填，直发客户用作发出方，调拨时用作收货方", "必填", "必填", "必填", "非必填", "非必填", "非必填", "非必填", "必填，物料编码", "必填", "非必填", "必填", "非必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填", "必填，单件", "必填", "非必填", "", "", "", "非必填", "非必填", "", "非必填", ""];
    var cell1Value_count = 0;
    var cell1Style1 = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    var cell1Style2 = createCellStyleFun(workbook,false,'背景颜色','red',true,true,true,true,'宋体',220); //工作簿对象，加粗，背景颜色，字体颜色，左上右下边框
    cell1Value_list.forEach(function(cell1Value){
        var row1_cell = row1.createCell(cell1Value_count);  //第一行-列
        if(cell1Value.indexOf("必填") >= 0 && cell1Value.indexOf("非必填") < 0){
            row1_cell.setCellStyle(cell1Style2);
        }else {
            row1_cell.setCellStyle(cell1Style1);
        }
        row1_cell.setCellValue(cell1Value);
        cell1Value_count++;
    })
    //c、数据行处理
    var hanghao = 2;//起始第三行
    var cellStyle = createCellStyleFun(workbook,false,'背景颜色','字体颜色',true,true,true,true,'宋体',220);
    //var value_title_list = ["business_type", "order_type", "batch_no", "site_no", "packing_list_no", "project_code", "project_name", "Forwarder", "incoterm", "ProjectCountry", "bl_no", "supplier", "source_destination", "deliveryMode", "dest_supplier", "dest_location_description", "LoadingDate", "Containers", "equipment", "ChineseName", "EnglishName", "HsCode", "new_ac_set", "product_name", "item_goods", "packing_specification", "weight_per", "Range", "qty", "qty", "package_type", "pkgs", "net_weight", "total_weight", "gross_weight", "volume_per_pallet", "length", "width", "height", "specification", "pallet_number", "plastic_packaging_material","container_no","seal_no","net_weight","truck_no","driver_name","driver_card","driver_tel"];
    var value_title_list = ["business_type", "order_type", "batch_no", "site_no", "packing_list_no", "project_code", "project_name", "Forwarder", "incoterm", "ProjectCountry", "bl_no", "dest_supplier", "dest_location_description", "deliveryMode", "supplier", "source_destination", "LoadingDate", "Containers", "equipment", "ChineseName", "EnglishName", "HsCode", "new_ac_set", "product_name", "item_goods", "packing_specification", "weight_per", "Range", "qty", "qty", "package_type", "pkgs", "net_weight", "total_weight", "gross_weight", "volume_per_pallet", "length", "width", "height", "specification", "pallet_number", "plastic_packaging_material","container_no","seal_no","net_weight","truck_no","driver_name","driver_card","driver_tel"];
    // 3. 处理排序后的分组数据
    for (var m = 0; m < sortedGroups.length; m++) {
        var groupItem = sortedGroups[m];
        var dataListByPalletNumber = groupItem.list;

        if (dataListByPalletNumber.length > 0) {
            logger.info("==========hanghao=========" + hanghao);
            logger.info("==========hanghao+dataListByPalletNumber.length=========" + (hanghao + dataListByPalletNumber.length - 1));

            if (dataListByPalletNumber.length > 1) {
                // 处理合并列
                // var callRangeAddress3 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 4, 4);
                var callRangeAddress17 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 18, 18);
                var callRangeAddress30 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 31, 31);
                var callRangeAddress32 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 33, 33);
                var callRangeAddress34 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 35, 35);
                var callRangeAddress35 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 36, 36);
                var callRangeAddress36 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 37, 37);
                var callRangeAddress37 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 38, 38);
                var callRangeAddress38 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 39, 39);
                var callRangeAddress39 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 40, 40);
                var callRangeAddress40 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 41, 41);
                var callRangeAddress41 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 42, 42);
                var callRangeAddress42 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 43, 43);
                var callRangeAddress43 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 44, 44);
                var callRangeAddress44 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 45, 45);
                var callRangeAddress45 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 46, 46);
                var callRangeAddress46 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 47, 47);
                var callRangeAddress47 = new CellRangeAddress(hanghao, hanghao + dataListByPalletNumber.length - 1, 48, 48);

                // sheet1.addMergedRegion(callRangeAddress3);
                sheet1.addMergedRegion(callRangeAddress17);
                sheet1.addMergedRegion(callRangeAddress30);
                sheet1.addMergedRegion(callRangeAddress32);
                sheet1.addMergedRegion(callRangeAddress34);
                sheet1.addMergedRegion(callRangeAddress35);
                sheet1.addMergedRegion(callRangeAddress36);
                sheet1.addMergedRegion(callRangeAddress37);
                sheet1.addMergedRegion(callRangeAddress38);
                sheet1.addMergedRegion(callRangeAddress39);
                sheet1.addMergedRegion(callRangeAddress40);
                sheet1.addMergedRegion(callRangeAddress41);
                sheet1.addMergedRegion(callRangeAddress42);
                sheet1.addMergedRegion(callRangeAddress43);
                sheet1.addMergedRegion(callRangeAddress44);
                sheet1.addMergedRegion(callRangeAddress45);
                sheet1.addMergedRegion(callRangeAddress46);
                sheet1.addMergedRegion(callRangeAddress47);
            }

            // 填充数据
            for (var i = 0; i < dataListByPalletNumber.length; i++) {
                var rown = sheet1.createRow(hanghao + i);
                for (var k = 0; k < value_title_list.length; k++) {
                    var rown_cellk = rown.createCell(k);
                    rown_cellk.setCellStyle(cellStyle);



                    if (value_title_list[k] == 'qty' || value_title_list[k] == 'power' || value_title_list[k] == 'pallets') {
                        var value = common.isNullOrEmpty(dataListByPalletNumber[i].get(value_title_list[k])) ? '' : dataListByPalletNumber[i].get(value_title_list[k]);
                    } else {
                        var value = common.isNullOrEmpty(dataListByPalletNumber[i].get(value_title_list[k])) ? '' : dataListByPalletNumber[i].get(value_title_list[k]).toString();
                    }

                    var cellValue = value;
                    if (k === 35 && value !== '') { // k=35对应MEA体积列，且数值非空
                        // 1. 先转成浮点数，避免字符串格式导致处理失败
                        var floatValue = parseFloat(value);
                        // 2. 四舍五入保留三位小数（Math.round处理：先乘1000放大，取整后再除以1000）
                        cellValue = Math.round(floatValue * 1000) / 1000;
                    }
                    if ((k === 32 || k === 33 || k===34 || k===41) && value !== '') {
                        // 1. 先转成浮点数，避免字符串格式导致处理失败
                        var floatValue = parseFloat(value);
                        // 2. 四舍五入保留两位小数（Math.round处理：先乘1000放大，取整后再除以1000）
                        cellValue = Math.round(floatValue * 100) / 100;
                    }
                    if (k == 41 || k == 38 || k == 37 || k == 36 || k == 35 || k == 34 || k == 33 || k == 32 || k == 31 || k == 29 || k == 28 || k == 26 || k == 17) {
                        rown_cellk.setCellValue(common.isNullOrEmpty(value) ? value : parseFloat(cellValue));
                    } else {
                        rown_cellk.setCellValue(cellValue);
                    }

                    if (i > 0) {
                        // if (k == 4 || k == 18 || k == 31 || k == 33 || k == 35 || k == 36 || k == 37 || k == 38 || k == 39 || k == 40 || k == 41) {
                        if (k == 18 || k == 31 || k == 33 || k == 35 || k == 36 || k == 37 || k == 38 || k == 39 || k == 40 || k == 41) {
                            rown_cellk.setCellValue('');
                        }
                    }
                }
            }

            hanghao = hanghao + dataListByPalletNumber.length;
        }
    }
    //冻结第一、二行
    sheet1.createFreezePane(0, 2);
    //设置模式字段数据集
    var dropdownOptions1 = ["调拨", "自寄"]
    var validationHelper = sheet1.getDataValidationHelper();
    // 创建一个下拉列表约束
    var constraint = validationHelper.createExplicitListConstraint(dropdownOptions1);
    // 定义单元格区域，例如A1:A10，你可以根据需要修改
    var addressList = new CellRangeAddressList(2, dataList.length+1, 13, 13); // 第三行开始，第14列---模式字段
    // 创建数据验证对象
    var validation = validationHelper.createValidation(constraint, addressList);
    // 如果需要，你可以设置下拉列表是否在单元格内显示（默认为true）
    validation.setShowErrorBox(true);
    // 应用数据验证到工作表
    sheet1.addValidationData(validation);

    //五、导出
    httpResponse.setContentType("application/octet-stream");
    httpResponse.setHeader("Content-disposition", "attachment;filename=outPutExcel.xls");
    httpResponse.flushBuffer();
    workbook.write(httpResponse.getOutputStream());
    workbook.close();
    logger.info("======tmSrmPackingSearchExcelOut======结束======")
}
servletActions.tmSrmPackingSearchExcelOutForSpl.action="tmSrmPackingSearchExcelOutForSpl"
servletActions.tmSrmPackingSearchExcelOutForSpl.transaction = true
servletActions.tmSrmPackingSearchExcelOutForSpl.transactionTimeout = 30000


function getWhereInStr(str1,str2) {
    if (str1 == '') {
        str1 = "'" + str2 + "'";
    }else {
        str1 = str1 + ",'" + str2 + "'";
    }
    return str1;
}
function createCellStyleFun(workbook,is_bold,backgroundColor,fontColor,frame_left,frame_top,frame_right,frame_bottom,fontName,fontHeight) {
    var style = workbook.createCellStyle();

    style.setAlignment(HorizontalAlignment.CENTER); //水平居中
    style.setVerticalAlignment(VerticalAlignment.CENTER); //垂直居中
    style.setWrapText(true);//设置自动换行

    if (frame_top) {
        style.setBorderTop(BorderStyle.THIN);// 上边框
        // style.setBorderTop(BorderStyle.BORDER_THIN);// 上边框
    }
    if (frame_right) {
        style.setBorderRight(BorderStyle.THIN);// 右边框
    }
    if (frame_bottom) {
        style.setBorderBottom(BorderStyle.THIN);// 下边框
    }
    if (frame_left) {
        style.setBorderLeft(BorderStyle.THIN);// 左边框
    }

    if (backgroundColor == 'grey_25_percent') {
        //设置背景颜色
        style.setFillForegroundColor(IndexedColors.GREY_25_PERCENT.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if(backgroundColor == 'yellow'){
        style.setFillForegroundColor(IndexedColors.YELLOW.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'pale_blue') {
        style.setFillForegroundColor(IndexedColors.PALE_BLUE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'light_turquoise') {
        style.setFillForegroundColor(IndexedColors.LIGHT_TURQUOISE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'light_orange') {
        style.setFillForegroundColor(IndexedColors.LIGHT_ORANGE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }else if (backgroundColor == 'tan') {
        style.setFillForegroundColor(IndexedColors.TAN.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
    }

    var font = workbook.createFont();  //创建字体
    if (is_bold) {  //是否加粗字体
        // font.setBoldweight(HSSFFont.BOLDWEIGHT_BOLD);
        font.setBold(true);
    }
    //默认字体为宋体
    font.setFontName(fontName);
    //设置字体大小
    font.setFontHeight(fontHeight);  //20=1
    // //设置字体颜色
    if (fontColor == 'red') {
        font.setColor(IndexedColors.RED.getIndex());
    }
    // //设置字体斜体
    // font.setItalic(true);
    // //设置字体下划线
    // font.setUnderline(Font.U_SINGLE);
    // //设置字体上标下标
    // font.setTypeOffset(Font.SS_SUPER);
    // //设置字体删除线
    // font.setStrikeout(true);
    style.setFont(font);

    return style;
}
//更新按票计费标识
actions.change_rate_bs = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    var sql="select shipment_no,is_rate_bs,confirm_status from tri_tm_shipment where bl_no='"+row.bl_no+"' and shipment_type='"+row.shipment_type+"' and shipment_no!='"+row.shipment_no+"'"
    logmsg("===查询sql为================="+sql);
    var selectData = $.queryService.jdbcTemplate.queryForList(sql);
    logmsg("==结果为================="+common.toJson(selectData));
    selectData.forEach(function (item){
        if(item.confirm_status!='NEW'){
            throw item.shipment_no+"已确认,请先取消确认"
        }
        if(item.is_rate_bs=='1'){
            $.queryService.createUpdate("tm_shipment").set("is_rate_bs","0").eq("shipment_no", item.shipment_no).update();
        }
    })
    $.queryService.createUpdate("tm_shipment").set("is_rate_bs","1").eq("shipment_no", row.shipment_no).update();
    response.message = "更新成功";
}

/*执行更新其他段运单的异步任务*/
tasks.sync_other_all_lane_shipment_info_task = function ($, taskContext, args) {
    try {
        common.sync_other_all_lane_shipment_info($,args[0],args[1],args[2])
    } catch (e) {
        logmsg("承运商订舱委托接口报错为"+e)
    }
}
