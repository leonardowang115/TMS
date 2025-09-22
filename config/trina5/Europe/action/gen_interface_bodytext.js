function logmsg(msg) {
    common.getLogger("**********get_eu_eta.js**********").info(msg);
}


// 推送订单给ES时将订单的map转换为json,使用HTTPREQUEST推送
common.order_data_toJson_es_http = function ($, data) {
    var down_api = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isCanDirect = data.isCanDirect;
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.owner = (common.isNullOrEmpty(data.owner) ? "Trina" : data.owner);// 固定值Trina
    row.agentName = (data.agent_name=='EASYSENT' ? "EasySent" : data.agent_name);
    row.channel = data.channel;
    row.totalQty = data.total_qty;
    row.totalVolumn = data.total_volumn;
    row.totalWeight = data.total_weight;
    row.totalMw = data.total_mw;
    row.sourceLocationName = data.source_location_name;
    row.sourceStockCode = data.sour_stock_code;
    row.sourcePortCode = data.discharge_port_code;//卸货港是欧洲订单的起始地
    row.sourLocationType = data.sour_location_type;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationName = data.dest_location_name;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    //RMA
    row.SNID = data.rma_sn_id;
    row.RMANo = data.rma_no;
    row.destLocationContact2 = data.rma_dest_contact2;
    row.destLocationContact3 = data.rma_dest_contact3;
    row.CsCode = data.rma_cs_code;

    // row.workGroup = data.work_group;
    // row.executeBu = data.execute_bu;
    // row.portOfSourceLocationName = data.source_port_name;
    // row.sourceLocationId = data.source_location_id;
    // row.destLocationId = data.dest_location_id;
    // row.destLocationType = data.dest_location_type;
    // row.requestReleaseDate = common.dateFormart(data.request_release_date, "yyyy-mm-dd hh:mi:ss");
    // row.etd = common.dateFormart(data.etd, "yyyy-mm-dd hh:mi:ss");
    // row.atd = common.dateFormart(data.atd, "yyyy-mm-dd hh:mi:ss");
    // row.eta = common.dateFormart(data.eta, "yyyy-mm-dd hh:mi:ss");
    // row.ata = common.dateFormart(data.ata, "yyyy-mm-dd hh:mi:ss");
    // row.containerType = data.container_type;
    // row.totalPallets = data.total_pallets;
    // row.dischargeDate = common.dateFormart(data.discharge_date, "yyyy-mm-dd hh:mi:ss");
    // row.bu = data.bu;

    var lineArray = common.arrayList();
    data.lines.forEach(function (line) {
        var line_row = common.hashMap();
        line_row.isDelete = common.isNullOrEmpty(line.is_delete) ? '0' : '1';
        line_row.orderLineNo = line.order_line_no;
        line_row.requestReleaseDate = common.dateFormart(line.request_release_date, "yyyy-mm-dd hh:mi:ss");
        line_row.releasesBatch = line.releases_batch;
        line_row.lotNo = line.lot_no;
        line_row.soNo = line.so_no;
        line_row.soLineNo = line.so_line_no;
        line_row.product = line.product;
        line_row.productCategory1 = line.product_category1;
        line_row.productCategory2 = line.product_category2;
        line_row.productCategory3 = line.product_category3;
        line_row.power = line.power;
        line_row.pallets = line.pallets || 1;
        line_row.qtyPerPallet = Math.round(line.qty_per_pallet || (line_row.qty / line_row.pallets));
        line_row.qty = line.qty;
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight || 0;
        line_row.volumn = line.volumn || 0;
        line_row.soTax = line.so_tax;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.opiNo = line.inter_company_po;
        line_row.containerSizeType = line.equipment;
        line_row.shipLine = line.ship_line;
        line_row.shipName = line.ship_name;
        line_row.voyageNumber = line.voyage_number;
        line_row.blNo = line.bl_no;
        line_row.bookingNo = line.booking_no;
        line_row.containerNo = line.container_no;
        line_row.sealNo = line.seal_no;
        line_row.originalETA = common.dateFormart(line.original_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.latestETA = common.dateFormart(line.latest_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.portOfSourceLocationCode = line.cn_source_port_code;
        line_row.portOfSourceLocationName = line.cn_source_port_name;
        line_row.SourcePortEtd = common.dateFormart(line.source_port_etd, "yyyy-mm-dd hh:mi:ss");
        line_row.SourcePortAtd = common.dateFormart(line.source_port_atd, "yyyy-mm-dd hh:mi:ss");
        line_row.WorkOrderID = line.rma_work_order_id;
        line_row.ReservationNo = line.rma_reservation_no;
        line_row.StockType = line.rma_stock_type;
        line_row.Whseid = line.rma_whseid;
        line_row.Currency = line.rma_currency;
        lineArray.add(line_row);
    });
    row.orderLineList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        if (attachment.attachment) {
            var file_list = attachment.attachment.split("|");
            file_list.forEach(function (file) {
                var attachment_row = common.hashMap();
                attachment_row.attachmentLineNo = attachment.attachment_line_no;
                attachment_row.attachmentType = attachment.attachment_type;
                var file_split = file.split("=");
                attachment_row.attachment = down_api + file_split[1];
                attachmentArray.add(attachment_row);
            });
        }

    });
    if (data.blArr) {
        data.blArr.forEach(function (attachment) {
            if (attachment.attachment) {
                var file_list = attachment.attachment.split("|");
                file_list.forEach(function (file) {
                    var attachment_row = common.hashMap();
                    attachment_row.attachmentLineNo = attachment.bl_no;
                    attachment_row.attachmentType = attachment.attachment_type;
                    var file_split = file.split("=");
                    attachment_row.attachment = down_api + file_split[1];
                    attachmentArray.add(attachment_row);
                });
            }
        });
    }
    if (attachmentArray.size() > 0) {
        row.orderAttachmentList = attachmentArray;
    }
    return common.toJson(row);
}


// 推送订单给OOCL时将订单的map转换为json,使用HTTPREQUEST推送
common.order_data_toJson_oocl_http = function ($, data) {
    var down_api = common.get_preference($, "Phase5Host", "http://172.22.2.118:8080") + "/handler/download_file?key=";
    // var bodyArray = common.arrayList();
    // datas.forEach(function (data) {
    var row = common.hashMap();
    row.isCanDirect = data.isCanDirect;
    row.isDelete = data.isDelete;
    row.orderNo = data.order_no;
    row.incoTerm = data.inco_term;
    row.customerPiNo = data.customer_pi_no;
    row.customerName = data.customer_name;
    row.orderType = data.order_type;
    row.businessType = data.business_type;
    row.laneType = data.lane_type;
    row.owner = (common.isNullOrEmpty(data.owner) ? "Trina" : data.owner);// 固定值Trina
    row.agentName = "OOCL";
    row.channel = data.channel;
    row.totalQty = data.total_qty;
    row.totalVolumn = data.total_volumn;
    row.totalWeight = data.total_weight;
    row.totalMw = data.total_mw;
    row.sourceLocationName = data.source_location_name;
    row.sourceStockCode = data.sour_stock_code;
    row.sourcePortCode = data.discharge_port_code;//卸货港是欧洲订单的起始地
    row.sourLocationType = data.sour_location_type;
    row.sourLocationCountry = data.sour_location_country;
    row.sourLocationPostal = data.sour_location_postal;
    row.sourLocationDescription = data.sour_location_description;
    row.destLocationName = data.dest_location_name;
    row.destStockCode = data.dest_stock_code;
    row.destLocationCountry = data.dest_location_country;
    row.destLocationPostal = data.dest_location_postal;
    row.destLocationDescription = data.dest_location_description;
    row.destLocationContact = data.dest_location_contact;
    row.destLocationContactTel = data.dest_location_contact_tel;
    row.destLocationContactEmail = data.dest_location_contact_email;
    row.ownerRemark = data.owner_remark;
    //RMA
    row.SNID = data.rma_sn_id;
    row.RMANo = data.rma_no;
    row.destLocationContact2 = data.rma_dest_contact2;
    row.destLocationContact3 = data.rma_dest_contact3;
    row.CsCode = data.rma_cs_code;

    // row.workGroup = data.work_group;
    // row.executeBu = data.execute_bu;
    // row.portOfSourceLocationName = data.source_port_name;
    // row.sourceLocationId = data.source_location_id;
    // row.destLocationId = data.dest_location_id;
    // row.destLocationType = data.dest_location_type;
    // row.requestReleaseDate = common.dateFormart(data.request_release_date, "yyyy-mm-dd hh:mi:ss");
    // row.etd = common.dateFormart(data.etd, "yyyy-mm-dd hh:mi:ss");
    // row.atd = common.dateFormart(data.atd, "yyyy-mm-dd hh:mi:ss");
    // row.eta = common.dateFormart(data.eta, "yyyy-mm-dd hh:mi:ss");
    // row.ata = common.dateFormart(data.ata, "yyyy-mm-dd hh:mi:ss");
    // row.containerType = data.container_type;
    // row.totalPallets = data.total_pallets;
    // row.dischargeDate = common.dateFormart(data.discharge_date, "yyyy-mm-dd hh:mi:ss");
    // row.bu = data.bu;

    var lineArray = common.arrayList();
    data.lines.forEach(function (line) {
        var line_row = common.hashMap();
        line_row.isDelete = common.isNullOrEmpty(line.is_delete) ? '0' : '1';
        line_row.orderLineNo = line.order_line_no;
        line_row.requestReleaseDate = common.dateFormart(line.request_release_date, "yyyy-mm-dd hh:mi:ss");
        line_row.releasesBatch = line.releases_batch;
        line_row.lotNo = line.lot_no;
        line_row.soNo = line.so_no;
        line_row.soLineNo = line.so_line_no;
        line_row.product = line.product;
        line_row.productCategory1 = line.product_category1;
        line_row.productCategory2 = line.product_category2;
        line_row.productCategory3 = line.product_category3;
        line_row.power = line.power;
        line_row.pallets = line.pallets || 1;
        line_row.qtyPerPallet = Math.round(line.qty_per_pallet || (line_row.qty / line_row.pallets));
        line_row.qty = line.qty;
        line_row.lineMw = line.line_mw;
        line_row.weight = line.weight || 0;
        line_row.volumn = line.volumn || 0;
        line_row.soTax = line.so_tax;
        line_row.location = line.location;
        line_row.watts = line.watts;
        line_row.opiNo = line.inter_company_po;
        line_row.containerSizeType = line.equipment;
        line_row.shipLine = line.ship_line;
        line_row.shipName = line.ship_name;
        line_row.voyageNumber = line.voyage_number;
        line_row.blNo = line.bl_no;
        line_row.bookingNo = line.booking_no;
        line_row.containerNo = line.container_no;
        line_row.sealNo = line.seal_no;
        line_row.originalETA = common.dateFormart(line.original_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.latestETA = common.dateFormart(line.latest_eta, "yyyy-mm-dd hh:mi:ss");
        line_row.portOfSourceLocationCode = line.cn_source_port_code;
        line_row.portOfSourceLocationName = line.cn_source_port_name;
        line_row.SourcePortEtd = common.dateFormart(line.source_port_etd, "yyyy-mm-dd hh:mi:ss");
        line_row.SourcePortAtd = common.dateFormart(line.source_port_atd, "yyyy-mm-dd hh:mi:ss");
        line_row.WorkOrderID = line.rma_work_order_id;
        line_row.ReservationNo = line.rma_reservation_no;
        line_row.StockType = line.rma_stock_type;
        line_row.Whseid = line.rma_whseid;
        line_row.Currency = line.rma_currency;
        lineArray.add(line_row);
    });
    row.tmsOrderDetailItemList = lineArray;
    var attachmentArray = common.arrayList();
    data.attachments.forEach(function (attachment) {
        if (attachment.attachment) {
            var file_list = attachment.attachment.split("|");
            file_list.forEach(function (file) {
                var attachment_row = common.hashMap();
                attachment_row.attachmentLineNo = attachment.attachment_line_no;
                attachment_row.attachmentType = attachment.attachment_type;
                var file_split = file.split("=");
                attachment_row.attachment = down_api + file_split[1];
                attachmentArray.add(attachment_row);
            });
        }

    });
    if (data.blArr) {
        data.blArr.forEach(function (attachment) {
            if (attachment.attachment) {
                var file_list = attachment.attachment.split("|");
                file_list.forEach(function (file) {
                    var attachment_row = common.hashMap();
                    attachment_row.attachmentLineNo = attachment.bl_no;
                    attachment_row.attachmentType = attachment.attachment_type;
                    var file_split = file.split("=");
                    attachment_row.attachment = down_api + file_split[1];
                    attachmentArray.add(attachment_row);
                });
            }
        });
    }
    if (attachmentArray.size() > 0) {
        row.tmsOrderAttachmentItemList = attachmentArray;
    }
    return common.toJson(row);
}
